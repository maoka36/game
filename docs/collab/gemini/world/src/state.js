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
        depositActive: null, // R18: { orderId, amount, ledgerId, status: 'held'|'settled'|'refunded' }
        depositSeq: 0,
        depositOrdersCompleted: 0,
        bigGuildInvited: false,
        bigGuildCoopAccepted: false,
        bigGuildCoopDeclined: false,
        bigGuildCoopDone: false,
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
let persistBlockedReason = null; // null | 'incompatible_version' | 'corrupted_json' | 'storage_unavailable'
let loadNotice = null;
const listeners = new Set();

const VALID_AREAS = new Set(['shop', 'overworld', 'guild', 'mine']);
const VALID_RANKS = new Set(['D', 'C', 'B', 'A', 'S']);

function isPlainObj(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function finiteOr(v, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function deepMerge(base, patch) {
  if (!isPlainObj(patch)) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(patch)) {
    const v = patch[k];
    if (isPlainObj(v) && isPlainObj(base[k])) {
      out[k] = deepMerge(base[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * R10: Strict schema sanitizer for loaded saves (`version === 1`).
 * Protects against malformed nested fields (e.g. `{"version":1,"bag":{"slots":null}}`, wrong types, invalid area, NaN gold)
 * while preserving every recoverable user item, balance, armor, discovered pattern, and claimed entitlement!
 */
export function sanitizeWorldState(parsed) {
  const def = createDefaultWorldState();
  const hadExplicitWarehouse = isPlainObj(parsed?.warehouseMaterials);
  const merged = deepMerge(def, parsed);
  let repairedFields = [];

  // 1) Smith identity
  if (!isPlainObj(merged.smith)) { merged.smith = def.smith; repairedFields.push('smith'); }
  merged.smith.gender = merged.smith.gender === 1 ? 1 : 0;
  if (typeof merged.smith.name !== 'string' || !merged.smith.name.trim()) merged.smith.name = def.smith.name;
  if (typeof merged.smith.makerMark !== 'string' || !merged.smith.makerMark.trim()) merged.smith.makerMark = def.smith.makerMark;
  if (merged.smith.hp !== null && (typeof merged.smith.hp !== 'number' || !Number.isFinite(merged.smith.hp) || merged.smith.hp <= 0)) {
    merged.smith.hp = null;
  }

  // 2) Location & area bounds
  if (!isPlainObj(merged.location)) { merged.location = def.location; repairedFields.push('location'); }
  if (!VALID_AREAS.has(merged.location.area)) { merged.location.area = 'shop'; repairedFields.push('location.area'); }
  merged.location.x = finiteOr(merged.location.x, def.location.x);
  merged.location.y = finiteOr(merged.location.y, def.location.y);
  merged.location.facing = merged.location.facing === -1 ? -1 : 1;
  if (!isPlainObj(merged.location.overworldPos)) merged.location.overworldPos = { ...def.location.overworldPos };
  merged.location.overworldPos.x = finiteOr(merged.location.overworldPos.x, 895);
  merged.location.overworldPos.y = finiteOr(merged.location.overworldPos.y, 3430);

  // 3) Bag structure (fixes `{"version":1,"bag":{"slots":null}}` crash!)
  if (!isPlainObj(merged.bag)) { merged.bag = def.bag; repairedFields.push('bag'); }
  const cap = Math.max(8, Math.min(16, Math.floor(finiteOr(merged.bag.capacity, 12))));
  merged.bag.capacity = cap;
  merged.bag.page = Math.max(0, Math.floor(finiteOr(merged.bag.page, 0)));
  if (!Array.isArray(merged.bag.slots)) {
    merged.bag.slots = Array(cap).fill(null);
    repairedFields.push('bag.slots');
  } else {
    merged.bag.slots = merged.bag.slots.slice(0, cap).map((sl) => {
      if (!sl || !isPlainObj(sl) || typeof sl.name !== 'string') return null;
      return { ...sl, count: Math.max(1, Math.floor(finiteOr(sl.count, 1))), maxStack: Math.max(1, Math.floor(finiteOr(sl.maxStack, 1))) };
    });
    while (merged.bag.slots.length < cap) merged.bag.slots.push(null);
  }
  if (merged.bag.safeSlot && (!isPlainObj(merged.bag.safeSlot) || typeof merged.bag.safeSlot.name !== 'string')) {
    merged.bag.safeSlot = null;
    repairedFields.push('bag.safeSlot');
  }
  if (!Array.isArray(merged.bag.groundDrops)) {
    merged.bag.groundDrops = [];
    repairedFields.push('bag.groundDrops');
  } else {
    merged.bag.groundDrops = merged.bag.groundDrops.filter((d) => isPlainObj(d) && isPlainObj(d.item) && typeof d.item.name === 'string' && VALID_AREAS.has(d.area));
  }
  if (merged.bag.overflowVault !== undefined && !Array.isArray(merged.bag.overflowVault)) {
    merged.bag.overflowVault = [];
    repairedFields.push('bag.overflowVault');
  }

  // 4) Items registry (preserve every valid item & repair broken map)
  if (!isPlainObj(merged.items)) {
    merged.items = { ...def.items };
    repairedFields.push('items');
  } else {
    for (const [id, it] of Object.entries(merged.items)) {
      if (!isPlainObj(it) || typeof it.owner !== 'string') {
        delete merged.items[id];
        repairedFields.push(`items.${id}`);
      } else {
        if (!it.itemId) it.itemId = id;
        if (it.maxDurability !== undefined) {
          if (typeof it.maxDurability === 'number' && Number.isFinite(it.maxDurability) && it.maxDurability > 0) {
            it.maxDurability = Number(it.maxDurability.toFixed(2));
          } else {
            delete it.maxDurability;
            repairedFields.push(`items.${id}.maxDurability`);
          }
        }
        if (it.currentDurability !== undefined) {
          if (typeof it.currentDurability === 'number' && Number.isFinite(it.currentDurability)) {
            let dur = Math.max(0, Number(it.currentDurability.toFixed(2)));
            if (typeof it.maxDurability === 'number') dur = Math.min(it.maxDurability, dur);
            it.currentDurability = dur;
          } else {
            delete it.currentDurability;
            repairedFields.push(`items.${id}.currentDurability`);
          }
        }
      }
    }
  }
  if (merged.smith.equippedWeaponId && !merged.items[merged.smith.equippedWeaponId]) {
    const owned = Object.values(merged.items).find((x) => x.owner === 'equipped:smith');
    merged.smith.equippedWeaponId = owned ? owned.itemId : null;
    repairedFields.push('smith.equippedWeaponId');
  }

  // 5) Ledger, cash & receipts conservation
  merged.initialGold = finiteOr(merged.initialGold, def.initialGold);
  if (!Array.isArray(merged.ledger)) {
    merged.ledger = [...def.ledger];
    repairedFields.push('ledger');
  } else {
    merged.ledger = merged.ledger.filter((e) => isPlainObj(e) && typeof e.delta === 'number' && Number.isFinite(e.delta));
    if (merged.ledger.length === 0) merged.ledger = [...def.ledger];
  }
  const ledgerSum = merged.ledger.reduce((acc, e) => acc + e.delta, merged.initialGold);
  merged.gold = finiteOr(merged.gold, ledgerSum);
  if (!Array.isArray(merged.receipts)) { merged.receipts = []; repairedFields.push('receipts'); }
  merged.nextSeq = Math.max(merged.ledger.length, Math.floor(finiteOr(merged.nextSeq, merged.ledger.length + 1)));

  // 6) Guild, map, caravan, mine, forge, notebook, social arrays/enums
  if (!isPlainObj(merged.guild) || !VALID_RANKS.has(merged.guild.rank)) {
    merged.guild = { ...def.guild, ...(isPlainObj(merged.guild) ? merged.guild : {}), rank: 'D' };
    repairedFields.push('guild');
  }
  if (!isPlainObj(merged.map)) merged.map = def.map;
  if (!Array.isArray(merged.map.visited)) merged.map.visited = ['capital'];
  if (!Array.isArray(merged.map.heard)) merged.map.heard = ['westBridge', 'windmill'];
  if (!isPlainObj(merged.mine)) merged.mine = def.mine;
  if (!Array.isArray(merged.mine.nodesMined)) merged.mine.nodesMined = [];
  if (!isPlainObj(merged.caravan)) merged.caravan = def.caravan;
  if (!Array.isArray(merged.caravan.orders)) merged.caravan.orders = [];

  if (!isPlainObj(merged.forge)) { merged.forge = def.forge; repairedFields.push('forge'); }
  if (!Array.isArray(merged.forge.lockedSlotIndices)) merged.forge.lockedSlotIndices = [];
  merged.forge.lockedSlotIndices = [...new Set(merged.forge.lockedSlotIndices.filter((n) => Number.isInteger(n) && n >= 0 && n < 10))];
  if (merged.forge.draftSlots !== null && (!Array.isArray(merged.forge.draftSlots) || merged.forge.draftSlots.length !== 10)) {
    merged.forge.draftSlots = null;
    repairedFields.push('forge.draftSlots');
  }
  if (!Array.isArray(merged.forge.savedPresets)) merged.forge.savedPresets = [];
  if (!Array.isArray(merged.forge.alloyUnlocked)) merged.forge.alloyUnlocked = [];
  if (!Array.isArray(merged.forge.discoveredPatterns)) merged.forge.discoveredPatterns = [];
  if (!Array.isArray(merged.forge.clues)) merged.forge.clues = [];
  if (!Array.isArray(merged.forge.committedOps)) merged.forge.committedOps = [];
  if (!isPlainObj(merged.forge.orderStates)) merged.forge.orderStates = {};

  if (!isPlainObj(merged.notebook)) { merged.notebook = def.notebook; repairedFields.push('notebook'); }
  for (const k of ['known', 'recommended', 'experimenting', 'rumors', 'trials', 'memories', 'contributions']) {
    if (!Array.isArray(merged.notebook[k])) {
      merged.notebook[k] = [...def.notebook[k]];
      repairedFields.push(`notebook.${k}`);
    }
  }

  if (!isPlainObj(merged.social)) { merged.social = def.social; repairedFields.push('social'); }
  if (!Array.isArray(merged.social.guildConsignments)) merged.social.guildConsignments = [];
  if (!Array.isArray(merged.social.retroGrantsClaimed)) merged.social.retroGrantsClaimed = [];
  if (!Array.isArray(merged.social.armorItems)) merged.social.armorItems = [];
  if (!Array.isArray(merged.materialSources)) merged.materialSources = [];
  if (!Array.isArray(merged.materialTransfers)) merged.materialTransfers = [];

  // Reconcile disjoint warehouseMaterials + bag slots
  reconcileLegacyWarehouse(merged, hadExplicitWarehouse);
  return { state: merged, repairedFields };
}

export function getWorldLoadNotice() {
  return loadNotice;
}
export function clearWorldLoadNotice() {
  loadNotice = null;
}

export function loadWorldState() {
  loadNotice = null;
  persistBlockedReason = null;
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageOk = false;
      persistBlockedReason = 'storage_unavailable';
      loadNotice = '当前环境不支持本地存储，已切换为临时内存试玩（本次进度不会保存）';
      state = createDefaultWorldState();
      return state;
    }
    const raw = window.localStorage.getItem(WORLD_STORAGE_KEY);
    storageOk = true;
    if (!raw) {
      persistBlockedReason = null;
      state = createDefaultWorldState();
      return state;
    }
    const parsed = JSON.parse(raw);
    if (!isPlainObj(parsed) || parsed.version !== SCHEMA_VERSION) {
      // S1: Incompatible version or non-object -> keep original raw string verbatim in localStorage and run temporary in-memory session!
      persistBlockedReason = 'incompatible_version';
      loadNotice = '检测到异常版本存档，已原样保留原档并进入临时内存试玩（本次进度不会保存）';
      state = createDefaultWorldState();
      return state;
    }
    const { state: clean, repairedFields } = sanitizeWorldState(parsed);
    state = clean;
    persistBlockedReason = null;
    if (repairedFields.length > 0) {
      loadNotice = `存档部分受损字段（${repairedFields.slice(0, 3).join('、')}）已安全修复，其余进度与作品已尽量保留`;
    }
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
    // Handles both invalid JSON (corrupted data -> preserve original raw string in memory-only temp session!) and SecurityError (blocked storage)!
    try {
      window.localStorage.getItem(WORLD_STORAGE_KEY);
      storageOk = true;
      persistBlockedReason = 'corrupted_json';
      loadNotice = '检测到损坏的存档文本，已原样保留原档并进入临时内存试玩（本次进度不会保存）';
    } catch {
      storageOk = false;
      persistBlockedReason = 'storage_unavailable';
      loadNotice = '浏览器禁用了本地存储，已切换为纯内存试玩模式（本次进度不会保存）';
    }
    state = createDefaultWorldState();
    return state;
  }
}

export function saveWorldState() {
  // S1: Never overwrite or delete an incompatible/corrupted original save during temporary in-memory play!
  if (persistBlockedReason !== null) {
    return false;
  }
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageOk = false;
      persistBlockedReason = 'storage_unavailable';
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

export function isTempMemorySession() {
  return persistBlockedReason !== null;
}

export function getWorldPersistenceStatus() {
  const tempSession = persistBlockedReason !== null;
  return {
    storageOk,
    tempSession,
    reason: persistBlockedReason,
    canSave: storageOk && !tempSession,
  };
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
  persistBlockedReason = null;
  loadNotice = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(WORLD_STORAGE_KEY);
      storageOk = true;
    } else {
      storageOk = false;
      persistBlockedReason = 'storage_unavailable';
    }
  } catch {
    storageOk = false;
    persistBlockedReason = 'storage_unavailable';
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
