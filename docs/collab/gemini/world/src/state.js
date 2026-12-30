// Single-source-of-truth persistent world state (`gemini_world_v1`).
// STRICT INVARIANTS:
//   - Only reads/writes the selected key (default `gemini_world_v1`) (NEVER touches `forge-squad-v1` or `gemini_feather_proto_v1`).
//   - Graceful fallback on corrupted JSON or blocked `localStorage` (SecurityError).
//   - Every physical sword/equipment item has unique `itemId`, immutable `creatorId`/`creatorName`/`makerMark`, and single `owner`.
//   - Every cash movement passes through `recordCash()` so `initialGold + sum(in) - sum(out) === gold`.

import {
  createDefaultWarehouseMaterials,
  reconcileLegacyWarehouse,
  syncMaterialsView,
} from './inventory.js';

export let WORLD_STORAGE_KEY = 'gemini_world_v1';
// Set by the entry point before reading storage. A scene with different coordinate
// units must never replace a save owned by the original world preview.
let profileStart;
export function configureWorldProfile({ storageKey, areas, shopSpawn }) {
  WORLD_STORAGE_KEY = storageKey;
  for (const area of areas) VALID_AREAS.add(area);
  profileStart = shopSpawn;
}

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
      x: profileStart?.x ?? 220,
      y: profileStart?.y ?? 230,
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
      // Opening commission: a new heavy sword from the caravan's own metal. See bran-commission.js.
      commission: { state: 'none', craft: null, opId: null, itemId: null, ledgerId: null, receiptNo: null, epilogue: false },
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
      pinnedRecipeId: null,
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
        patrolSupply: { state: 'none', craft: null, opId: null, itemId: null, ledgerId: null, receiptNo: null },
      },
      guardBracer: { offered: false, deferred: false, done: false }, // F28
      guildConsignments: [], // F05, F29
      pinnedGoal: null, // F30: { kind, title, detail, targetLandmark }
      retroGrantsClaimed: [], // F14: One-time retroactive grants for legacy saves
      armorItems: [], // F28: Only populated after armor unlocks (or kept if legacy save had armor)
    },
    // C03: Minimal overworld spawn cooldown & unclaimed wild drop persistence (keyed by stable spawnId & dropId)
    worldRuntime: {
      spawns: {}, // { [spawnId]: { respawnAtMs } }
      pendingDrops: [], // [{ dropId, x, y, age, gold, item }]
      claimedDropIds: [], // bounded recent claimed dropIds to prevent replay/duplication
      dropSeq: 1,
    },
    // C10–C12: Chapter 1 "没有人签字" & Dawn Capital street continuity state (optional, non-blocking)
    chapter1: {
      grevenAsked: false,
      grevenResponse: null, // 'polite_wait' | 'firm_self' | 'left_early'
      slipDropped: false,
      noraDrawnMap: false,
      noraDeclined: false,
      maeveMet: false,
      maeveDecision: null, // 'deferred' | 'guided_small_guild' | 'declined'
      pinHintSeen: false,
      smallGuildDoorSignChanged: false,
      smallGuildProofReceiptNo: null,
      skippedForVeteran: false,
    },
    // L05–L12: Minimal one-time personal revisit facts inside existing `gemini_world_v1` (ZERO extra storage keys!)
    cityLife: {
      eileenMet: false,
      eileenSwordSeenItemId: null,
      eileenSwordSeenOrderId: null,
      eileenSwordSeenLedgerId: null,
      eileenSwordSeenReceiptNo: null,
      rackCheckedItemId: null,
      rackCheckedReceiptNo: null,
      patrolPhaseSec: 0, // Saved piggyback on normal saves only (never triggers standalone idle writes!)
    },
  };
}

let state = createDefaultWorldState();
let storageOk = true;
let persistBlockedReason = null; // null | 'incompatible_version' | 'corrupted_json' | 'storage_unavailable' | 'unrecoverable_conflict' | 'external_change'
let lastSaveFailed = false;
let lastSaveError = null;
let loadNotice = null;
// undefined = this document never successfully read storage, null = it read an empty slot.
let lastPersistedRaw;
const listeners = new Set();
const saveErrorListeners = new Set();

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

  // 5) Ledger, cash & receipts conservation + C02 unrecoverable conflict check
  const rawLedgerValid = Array.isArray(parsed?.ledger);
  const rawItemsValid = isPlainObj(parsed?.items);
  const rawReceiptsValid = Array.isArray(parsed?.receipts);
  const rawBranDamaged = parsed && 'bran' in parsed && !isPlainObj(parsed.bran);
  const rawWestCartDamaged = parsed && 'westCart' in parsed && !isPlainObj(parsed.westCart);
  const rawLeaDamaged = parsed && 'lea' in parsed && !isPlainObj(parsed.lea);

  let unrecoverableConflict = null;
  if (!rawLedgerValid && (
    (typeof parsed?.gold === 'number' && Number.isFinite(parsed.gold) && parsed.gold !== def.initialGold) ||
    (rawReceiptsValid && parsed.receipts.length > 0) ||
    rawBranDamaged ||
    rawWestCartDamaged
  )) {
    unrecoverableConflict = 'ledger_missing_with_progress';
  }
  if (!unrecoverableConflict && !rawItemsValid && (
    (rawReceiptsValid && parsed.receipts.length > 0) ||
    rawLeaDamaged
  )) {
    unrecoverableConflict = 'items_missing_with_receipts';
  }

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
  if (!Array.isArray(merged.receipts)) {
    merged.receipts = [];
    repairedFields.push('receipts');
  } else {
    merged.receipts = merged.receipts.filter((r) => isPlainObj(r) && typeof r.orderId === 'string');
  }
  merged.nextSeq = Math.max(merged.ledger.length, Math.floor(finiteOr(merged.nextSeq, merged.ledger.length + 1)));

  // C02: Verify receipts against items registry so settled orders cannot silently duplicate items/payouts!
  if (!unrecoverableConflict) {
    for (const rc of merged.receipts) {
      if (rc.itemId) {
        const it = merged.items[rc.itemId];
        if (!it || (typeof it.owner === 'string' && !it.owner.startsWith('sold:'))) {
          unrecoverableConflict = `receipt_item_conflict:${rc.itemId}`;
          break;
        }
      }
    }
  }

  // 5.5) C02: Deep field-by-field repair for settings, bran, westCart, lea, village, apprentice (handles null/missing/array/wrong-type!)
  if (!isPlainObj(merged.settings)) {
    merged.settings = { ...def.settings };
    repairedFields.push('settings');
  } else {
    merged.settings.reduceFlash = Boolean(merged.settings.reduceFlash);
    merged.settings.skipAnim = Boolean(merged.settings.skipAnim);
    merged.settings.muted = Boolean(merged.settings.muted);
  }

  // Reconcile Bran from ledger (`bran_repair` / `bran-repair-once`) & items (`equipped:bran`)
  const branLedger = merged.ledger.find((e) => e.kind === 'bran_repair' || e.refId === 'bran-repair-once');
  const branAssignedItem = Object.values(merged.items).find((x) => x.owner === 'equipped:bran');
  const VALID_BRAN_STATES = new Set(['inShop', 'walking', 'atSquare', 'atBridge', 'following']);
  if (!isPlainObj(merged.bran)) {
    merged.bran = { ...def.bran };
    repairedFields.push('bran');
    if (branLedger) {
      merged.bran.repaired = true;
      merged.bran.repairFeePaid = true;
      merged.bran.repairLedgerId = branLedger.id || null;
      merged.bran.state = 'atSquare';
      merged.bran.x = 968;
      merged.bran.y = 3435;
      merged.smith.signboardHung = true;
    }
    if (branAssignedItem) merged.bran.assignedWeaponId = branAssignedItem.itemId;
  } else {
    merged.bran.repaired = Boolean(merged.bran.repaired || branLedger);
    merged.bran.repairFeePaid = Boolean(merged.bran.repairFeePaid || branLedger);
    if (!merged.bran.repairLedgerId && branLedger) merged.bran.repairLedgerId = branLedger.id || null;
    merged.bran.following = Boolean(merged.bran.following);
    if (!VALID_BRAN_STATES.has(merged.bran.state)) {
      merged.bran.state = merged.bran.repaired ? 'atSquare' : 'inShop';
      repairedFields.push('bran.state');
    }
    merged.bran.x = finiteOr(merged.bran.x, merged.bran.repaired ? 968 : def.bran.x);
    merged.bran.y = finiteOr(merged.bran.y, merged.bran.repaired ? 3435 : def.bran.y);
    if (merged.bran.assignedWeaponId && !merged.items[merged.bran.assignedWeaponId]) {
      merged.bran.assignedWeaponId = branAssignedItem ? branAssignedItem.itemId : null;
      repairedFields.push('bran.assignedWeaponId');
    } else if (!merged.bran.assignedWeaponId && branAssignedItem) {
      merged.bran.assignedWeaponId = branAssignedItem.itemId;
    }
  }

  // The opening commission follows its receipt first, then the finished sword, then the draft.
  {
    const c = isPlainObj(merged.bran.commission) ? merged.bran.commission : {};
    const made = Object.values(merged.items).find((x) => x.commissionOrderId === 'order-bran-first-01');
    const paid = merged.receipts.find((r) => r.orderId === 'order-bran-first-01');
    merged.bran.commission = {
      state: paid ? 'delivered' : made ? 'ready' : c.state === 'forging' ? 'forging' : 'none',
      craft: !made && isPlainObj(c.craft) ? c.craft : null,
      opId: typeof c.opId === 'string' ? c.opId : null,
      itemId: made ? made.itemId : null,
      ledgerId: paid?.ledgerId || null,
      receiptNo: paid?.receiptNo || null,
      epilogue: Boolean(c.epilogue),
    };
    if (paid) merged.bran.repaired = true;
  }

  // Reconcile WestCart from ledger (`west_bridge_clear`) & notebook memories/contributions
  const bridgeLedger = merged.ledger.find((e) => e.kind === 'west_bridge_clear' || (typeof e.refId === 'string' && e.refId.startsWith('west-bridge-trip-')));
  const wfReceipt = merged.receipts.find((r) => r.orderId === 'order-white-feather-01');
  const leaSoldItem = (wfReceipt?.itemId && merged.items[wfReceipt.itemId])
    || Object.values(merged.items).find((x) => x.owner === 'sold:lea')
    || null;
  if (!isPlainObj(merged.westCart)) {
    merged.westCart = { ...def.westCart };
    repairedFields.push('westCart');
    if (bridgeLedger) {
      const lbl = String(bridgeLedger.label || '');
      const inferredEscort = lbl.includes('莉雅') ? 'lea' : lbl.includes('布兰') ? 'bran' : 'smith';
      merged.westCart.cleared = true;
      merged.westCart.ropeCut = true;
      merged.westCart.discovered = true;
      merged.westCart.phase = 'cleared';
      merged.westCart.cartY = 2030;
      merged.westCart.firstRewardLedgerId = bridgeLedger.id || null;
      merged.westCart.escortActual = inferredEscort;
      merged.westCart.escortWeaponId = inferredEscort === 'lea'
        ? (leaSoldItem?.itemId || null)
        : inferredEscort === 'bran'
          ? (merged.bran.assignedWeaponId || 'bran-default')
          : (merged.smith.equippedWeaponId || 'smith-default');
      if (isPlainObj(merged.social) && merged.social.whiteFeatherReferred) {
        merged.westCart.guardRepaired = true;
        merged.westCart.guardRepairHits = 3;
      }
    }
  } else {
    merged.westCart.tripNo = Math.max(1, Math.floor(finiteOr(merged.westCart.tripNo, 1)));
    merged.westCart.discovered = Boolean(merged.westCart.discovered || bridgeLedger);
    merged.westCart.cleared = Boolean(merged.westCart.cleared || bridgeLedger);
    merged.westCart.ropeCut = Boolean(merged.westCart.ropeCut || merged.westCart.cleared);
    merged.westCart.guardRepaired = Boolean(merged.westCart.guardRepaired);
    merged.westCart.guardRepairHits = Math.max(0, Math.floor(finiteOr(merged.westCart.guardRepairHits, 0)));
    merged.westCart.cartX = finiteOr(merged.westCart.cartX, def.westCart.cartX);
    merged.westCart.cartY = finiteOr(merged.westCart.cartY, merged.westCart.cleared ? 2030 : def.westCart.cartY);
    if (!merged.westCart.firstRewardLedgerId && bridgeLedger) merged.westCart.firstRewardLedgerId = bridgeLedger.id || null;
  }

  // Reconcile Lea from White Feather receipt & `sold:lea` item
  const VALID_LEA_STATES = new Set(['atShopCounter', 'walkingToBridge', 'atBridge', 'returningShop', 'atShopRepair']);
  if (!isPlainObj(merged.lea)) {
    merged.lea = { ...def.lea };
    repairedFields.push('lea');
    if (wfReceipt || leaSoldItem) {
      merged.lea.orderAccepted = true;
      merged.lea.deliveredItemId = leaSoldItem?.itemId || wfReceipt?.itemId || null;
      merged.lea.deliveredReceiptNo = wfReceipt?.receiptNo || null;
      if (merged.westCart.cleared && merged.westCart.escortActual === 'lea' && !merged.westCart.guardRepaired) {
        merged.lea.state = 'atShopRepair';
        merged.lea.x = 314;
        merged.lea.y = 174;
      } else if (merged.westCart.cleared) {
        merged.lea.state = 'atShopCounter';
        merged.lea.x = def.lea.x;
        merged.lea.y = def.lea.y;
      } else {
        merged.lea.state = 'atBridge';
        merged.lea.x = 515;
        merged.lea.y = 2325;
      }
    }
  } else {
    merged.lea.orderAccepted = Boolean(merged.lea.orderAccepted || wfReceipt || leaSoldItem);
    if (!merged.lea.deliveredItemId && (leaSoldItem || wfReceipt?.itemId)) {
      merged.lea.deliveredItemId = leaSoldItem?.itemId || wfReceipt?.itemId || null;
    }
    if (!merged.lea.deliveredReceiptNo && wfReceipt?.receiptNo) {
      merged.lea.deliveredReceiptNo = wfReceipt.receiptNo;
    }
    if (!VALID_LEA_STATES.has(merged.lea.state)) {
      merged.lea.state = merged.lea.deliveredItemId && !merged.westCart.cleared ? 'atBridge' : 'atShopCounter';
      repairedFields.push('lea.state');
    }
    merged.lea.x = finiteOr(merged.lea.x, def.lea.x);
    merged.lea.y = finiteOr(merged.lea.y, def.lea.y);
    merged.lea.pathIndex = Math.max(0, Math.floor(finiteOr(merged.lea.pathIndex, 0)));
    merged.lea.followingPlayer = Boolean(merged.lea.followingPlayer);
  }

  // Reconcile Village & Apprentice if null/non-object
  if (!isPlainObj(merged.village)) {
    merged.village = { ...def.village };
    repairedFields.push('village');
    const miraMillLed = merged.ledger.find((e) => e.kind === 'mira_windmill');
    const miraReLed = merged.ledger.find((e) => e.kind === 'mira_reorder');
    if (miraMillLed) {
      merged.village.visited = true;
      merged.village.miraSigned = true;
      merged.village.windmillFixed = true;
      merged.village.steelClaimed = true;
      merged.village.miraLedgerId = miraMillLed.id || null;
    }
    if (miraReLed) {
      merged.village.reorderAccepted = true;
      merged.village.reorderDone = true;
      merged.village.reorderLedgerId = miraReLed.id || null;
    }
  }
  if (!isPlainObj(merged.apprentice)) {
    merged.apprentice = { ...def.apprentice };
    repairedFields.push('apprentice');
  } else {
    merged.apprentice.unlocked = merged.apprentice.unlocked !== false;
    merged.apprentice.completedCount = Math.max(0, Math.floor(finiteOr(merged.apprentice.completedCount, 0)));
    if (merged.apprentice.activeOrder !== null && !isPlainObj(merged.apprentice.activeOrder)) {
      merged.apprentice.activeOrder = null;
      repairedFields.push('apprentice.activeOrder');
    }
  }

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

  if (typeof merged.notebook.pinnedRecipeId !== 'string' ||
      !merged.notebook.known.includes(merged.notebook.pinnedRecipeId)) {
    merged.notebook.pinnedRecipeId = null;
  }

  if (!isPlainObj(merged.social)) { merged.social = def.social; repairedFields.push('social'); }
  if (!isPlainObj(merged.social.sparringTrial)) { merged.social.sparringTrial = { ...def.social.sparringTrial }; repairedFields.push('social.sparringTrial'); }
  if (!isPlainObj(merged.social.smallGuild)) { merged.social.smallGuild = { ...def.social.smallGuild }; repairedFields.push('social.smallGuild'); }
  // Reconcile Maeve single-sword patrol supply strictly from real receipt -> real Maeve item -> valid forging draft.
  // NEVER fabricates signed/delivered state, NEVER touches bran.commission, and migrates legacy saves cleanly.
  {
    const ps = isPlainObj(merged.social.smallGuild.patrolSupply) ? merged.social.smallGuild.patrolSupply : {};
    const patrolReceipt = merged.receipts.find((r) => isPlainObj(r) && r.orderId === 'order-small-guild-01');
    const patrolLedger = patrolReceipt?.ledgerId
      ? merged.ledger.find((e) => isPlainObj(e) && e.id === patrolReceipt.ledgerId && (!e.refId || e.refId === 'order-small-guild-01'))
      : null;
    const patrolItem = patrolReceipt?.itemId ? merged.items[patrolReceipt.itemId] : null;
    const verifiedPaid = Boolean(
      patrolReceipt
      && patrolLedger
      && isPlainObj(patrolItem)
      && patrolItem.kind === 'sword'
      && patrolItem.formed === true
      && patrolItem.owner === 'sold:hark'
    );
    const maeveMadeItem = Object.values(merged.items).find(
      (x) => isPlainObj(x) && x.kind === 'sword' && x.suppliedBy === 'maeve' && x.commissionOrderId === 'order-small-guild-01'
    ) || null;
    const readyItem = !verifiedPaid && maeveMadeItem && maeveMadeItem.owner === 'reserved' && maeveMadeItem.formed === true
      ? maeveMadeItem
      : null;
    const VALID_CRAFT_STAGES = new Set(['smelt', 'hammer', 'grind', 'fit']);
    const validCraftObj = isPlainObj(ps.craft)
      && ps.craft.v === 1
      && VALID_CRAFT_STAGES.has(ps.craft.stage)
      && Array.isArray(ps.craft.w) && ps.craft.w.length === 3 && ps.craft.w.every(Number.isFinite)
      && Number.isFinite(ps.craft.heat)
      && [ps.craft.deep, ps.craft.up, ps.craft.spots, ps.craft.cracks, ps.craft.off].every(Array.isArray)
      && (ps.craft.stage !== 'grind' || (Array.isArray(ps.craft.edge) && ps.craft.edge.length === 32));
    const isMaeveDelivered = Boolean(
      verifiedPaid && (patrolReceipt.suppliedBy === 'maeve' || (maeveMadeItem && patrolReceipt.itemId === maeveMadeItem.itemId))
    );
    const isCampaignTrial = ps.mode === 'campaign_trial' && ps.grantSource === 'maeve_campaign_grant';
    const isForging = !verifiedPaid && !readyItem && ps.state === 'forging';
    const isAccepted = isCampaignTrial && !verifiedPaid && !readyItem && !isForging && ps.state === 'accepted';
    const baseSupply = {
      state: isMaeveDelivered ? 'delivered' : readyItem ? 'ready' : isForging ? 'forging' : isAccepted ? 'accepted' : 'none',
      craft: isForging && validCraftObj ? ps.craft : null,
      opId: (isForging || readyItem || isMaeveDelivered) && typeof ps.opId === 'string' ? ps.opId : null,
      itemId: isMaeveDelivered ? patrolReceipt.itemId : readyItem ? readyItem.itemId : null,
      ledgerId: isMaeveDelivered ? patrolReceipt.ledgerId : null,
      receiptNo: isMaeveDelivered ? (patrolReceipt.receiptNo || null) : null,
    };
    if (isCampaignTrial && (isAccepted || isForging || readyItem || isMaeveDelivered)) {
      baseSupply.mode = 'campaign_trial';
      baseSupply.grantSource = 'maeve_campaign_grant';
      baseSupply.handleChoice = ps.handleChoice === 'leather' ? 'leather' : 'wood';
      baseSupply.attempts = Math.max(0, Math.floor(finiteOr(ps.attempts, 0)));
    }
    merged.social.smallGuild.patrolSupply = baseSupply;
  }
  if (!isPlainObj(merged.social.guardBracer)) { merged.social.guardBracer = { ...def.social.guardBracer }; repairedFields.push('social.guardBracer'); }
  if (!Array.isArray(merged.social.guildConsignments)) merged.social.guildConsignments = [];
  if (!Array.isArray(merged.social.retroGrantsClaimed)) merged.social.retroGrantsClaimed = [];
  if (!Array.isArray(merged.social.armorItems)) merged.social.armorItems = [];
  if (!Array.isArray(merged.materialSources)) merged.materialSources = [];
  if (!Array.isArray(merged.materialTransfers)) merged.materialTransfers = [];

  // C03: Sanitize worldRuntime (spawns cooldown map + pending unclaimed drops)
  if (!isPlainObj(merged.worldRuntime)) {
    merged.worldRuntime = { ...def.worldRuntime };
  }
  if (!isPlainObj(merged.worldRuntime.spawns)) {
    merged.worldRuntime.spawns = {};
  } else {
    for (const [spId, rec] of Object.entries(merged.worldRuntime.spawns)) {
      if (!isPlainObj(rec) || typeof rec.respawnAtMs !== 'number' || !Number.isFinite(rec.respawnAtMs) || rec.respawnAtMs <= 0) {
        delete merged.worldRuntime.spawns[spId];
      }
    }
  }
  if (!Array.isArray(merged.worldRuntime.pendingDrops)) {
    merged.worldRuntime.pendingDrops = [];
  } else {
    merged.worldRuntime.pendingDrops = merged.worldRuntime.pendingDrops.filter((d) => (
      isPlainObj(d)
      && typeof d.dropId === 'string'
      && typeof d.x === 'number' && Number.isFinite(d.x)
      && typeof d.y === 'number' && Number.isFinite(d.y)
    ));
  }
  if (!Array.isArray(merged.worldRuntime.claimedDropIds)) {
    merged.worldRuntime.claimedDropIds = [];
  } else {
    merged.worldRuntime.claimedDropIds = merged.worldRuntime.claimedDropIds.filter((id) => typeof id === 'string').slice(-64);
  }
  merged.worldRuntime.dropSeq = Math.max(1, Math.floor(finiteOr(merged.worldRuntime.dropSeq, 1)));

  // C10–C12: Sanitize chapter1 state
  if (!isPlainObj(merged.chapter1)) {
    merged.chapter1 = { ...def.chapter1 };
  } else {
    merged.chapter1.grevenAsked = Boolean(merged.chapter1.grevenAsked);
    merged.chapter1.slipDropped = Boolean(merged.chapter1.slipDropped);
    merged.chapter1.noraDrawnMap = Boolean(merged.chapter1.noraDrawnMap);
    merged.chapter1.noraDeclined = Boolean(merged.chapter1.noraDeclined);
    merged.chapter1.maeveMet = Boolean(merged.chapter1.maeveMet);
    merged.chapter1.pinHintSeen = Boolean(merged.chapter1.pinHintSeen);
    merged.chapter1.smallGuildDoorSignChanged = Boolean(merged.chapter1.smallGuildDoorSignChanged);
    merged.chapter1.skippedForVeteran = Boolean(merged.chapter1.skippedForVeteran);
  }

  // L05–L12: Sanitize cityLife minimal revisit facts (old v1 saves get safe defaults without losing any progress!)
  if (!isPlainObj(merged.cityLife)) {
    merged.cityLife = { ...def.cityLife };
  } else {
    merged.cityLife.eileenMet = Boolean(merged.cityLife.eileenMet);
    merged.cityLife.eileenSwordSeenItemId = typeof merged.cityLife.eileenSwordSeenItemId === 'string' ? merged.cityLife.eileenSwordSeenItemId : null;
    merged.cityLife.eileenSwordSeenOrderId = typeof merged.cityLife.eileenSwordSeenOrderId === 'string' ? merged.cityLife.eileenSwordSeenOrderId : null;
    merged.cityLife.eileenSwordSeenLedgerId = typeof merged.cityLife.eileenSwordSeenLedgerId === 'string' ? merged.cityLife.eileenSwordSeenLedgerId : null;
    merged.cityLife.eileenSwordSeenReceiptNo = typeof merged.cityLife.eileenSwordSeenReceiptNo === 'string' ? merged.cityLife.eileenSwordSeenReceiptNo : null;
    merged.cityLife.rackCheckedItemId = typeof merged.cityLife.rackCheckedItemId === 'string' ? merged.cityLife.rackCheckedItemId : null;
    merged.cityLife.rackCheckedReceiptNo = typeof merged.cityLife.rackCheckedReceiptNo === 'string' ? merged.cityLife.rackCheckedReceiptNo : null;
    merged.cityLife.patrolPhaseSec = Math.max(0, finiteOr(merged.cityLife.patrolPhaseSec, 0));
  }

  // Reconcile disjoint warehouseMaterials + bag slots
  reconcileLegacyWarehouse(merged, hadExplicitWarehouse);
  return { state: merged, repairedFields, unrecoverableConflict };
}

export function getWorldLoadNotice() {
  return loadNotice;
}
export function clearWorldLoadNotice() {
  loadNotice = null;
}

export function onWorldSaveError(cb) {
  saveErrorListeners.add(cb);
  return () => saveErrorListeners.delete(cb);
}

export function loadWorldState() {
  lastPersistedRaw = undefined;
  loadNotice = null;
  persistBlockedReason = null;
  lastSaveFailed = false;
  lastSaveError = null;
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
    lastPersistedRaw = raw;
    // C01: STRICTLY distinguish missing key (`raw === null`) from empty string `""` or whitespace `" "`!
    if (raw === null) {
      persistBlockedReason = null;
      state = createDefaultWorldState();
      return state;
    }
    if (raw.trim() === '') {
      persistBlockedReason = 'corrupted_json';
      loadNotice = '检测到空白存档键，已原样保留原档并进入临时内存试玩（本次进度不会保存）';
      state = createDefaultWorldState();
      return state;
    }
    const parsed = JSON.parse(raw);
    if (!isPlainObj(parsed) || parsed.version !== SCHEMA_VERSION) {
      // S1/C01: Incompatible version or non-object -> keep original raw string verbatim in localStorage and run temporary in-memory session!
      persistBlockedReason = 'incompatible_version';
      loadNotice = '检测到异常版本存档，已原样保留原档并进入临时内存试玩（本次进度不会保存）';
      state = createDefaultWorldState();
      return state;
    }
    const { state: clean, repairedFields, unrecoverableConflict } = sanitizeWorldState(parsed);
    if (unrecoverableConflict) {
      // C02: Unrecoverable receipt/ledger/item conflict -> preserve original raw save verbatim & run safe temporary memory session!
      persistBlockedReason = 'unrecoverable_conflict';
      loadNotice = '检测到旧档关键凭据与缺失字段冲突，为避免重复领钱或复制物品已保留原档并以临时内存试玩（本次进度不会保存）';
      state = createDefaultWorldState();
      return state;
    }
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

function reportSaveError(err) {
  lastSaveFailed = true;
  lastSaveError = err?.name || 'WriteError';
  saveErrorListeners.forEach(cb => {
    try { cb(lastSaveError, err); } catch {}
  });
  return false;
}

// A stale page must not overwrite a newer stamp, settlement or deliberate reset.
// Compare the live bytes even if a storage event is still queued or the tab was frozen.
function checkRevision(storage) {
  if (persistBlockedReason === 'external_change') return false;
  if (lastPersistedRaw === undefined || storage.getItem(WORLD_STORAGE_KEY) !== lastPersistedRaw) {
    persistBlockedReason = 'external_change';
    return reportSaveError({name: 'ExternalChange'});
  }
  return true;
}

export function saveWorldState() {
  if (persistBlockedReason !== null) return false;
  try {
    const storage = typeof window !== 'undefined' && window.localStorage;
    if (!storage) {
      storageOk = false;
      persistBlockedReason = 'storage_unavailable';
      return reportSaveError({name:'StorageUnavailable'});
    }
    const serialized = JSON.stringify(state);
    if (!checkRevision(storage)) return false;
    storage.setItem(WORLD_STORAGE_KEY, serialized);
    lastPersistedRaw = serialized;
    storageOk = true;
    lastSaveFailed = false;
    lastSaveError = null;
    return true;
  } catch (err) {
    storageOk = false;
    return reportSaveError(err);
  }
}

export function getWorldState() {
  return state;
}

export function hasExternalStorageMutation() {
  if (persistBlockedReason === 'external_change') return true;
  if (lastPersistedRaw === undefined) return false;
  try {
    return !checkRevision(window.localStorage);
  } catch {
    // The next attempted write handles a blocked storage API as a write error.
    return false;
  }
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
    lastSaveFailed,
    lastSaveError,
  };
}

export function mutateWorld(fn, persist = true) {
  fn(state);
  syncMaterialsView(state);
  if (persist) saveWorldState();
  listeners.forEach((cb) => cb(state));
  return state;
}

/**
 * Appends a cash ledger entry in-memory without saving yet (for atomic multi-field transactions).
 * Enforces idempotency on `(kind, refId)` and keeps `gold === initialGold + sum(ledger.delta)`.
 */
export function appendCashMut(st, delta, kind, label, refId = null) {
  if (refId && st.ledger.some((e) => e.kind === kind && e.refId === refId)) {
    return null;
  }
  const entry = {
    id: `led-${st.nextSeq++}`,
    seq: st.ledger.length,
    delta: Number(delta) || 0,
    balance: st.gold + (Number(delta) || 0),
    kind,
    label,
    refId,
  };
  st.gold = entry.balance;
  st.ledger.push(entry);
  return entry;
}

/**
 * Executes a multi-field transaction (gold, ledger, item owner, order state, receipt)
 * atomically on a staged clone with ONE single `localStorage.setItem` write.
 * - Live `state` is NEVER mutated (and preserves its object identity) if `fn` aborts/fails
 *   OR if `localStorage.setItem` throws (QuotaExceededError / SecurityError / ExternalChange).
 * - On write failure, returns `{ ok: false, reason: 'save_failed', error }` so caller can retry cleanly.
 */
export function commitAtomicWorldTx(fn) {
  const draft = structuredClone(state);
  const canAttemptPersist = persistBlockedReason === null;
  const result = fn(draft);
  if (!result || result.ok === false) {
    return result || { ok: false, reason: 'aborted' };
  }
  syncMaterialsView(draft);
  if (canAttemptPersist) {
    try {
      const storage = typeof window !== 'undefined' && window.localStorage;
      if (!storage) {
        storageOk = false;
        persistBlockedReason = 'storage_unavailable';
        reportSaveError({ name: 'StorageUnavailable' });
        return { ok: false, reason: 'save_failed', error: 'StorageUnavailable' };
      }
      const serialized = JSON.stringify(draft);
      if (!checkRevision(storage)) {
        return { ok: false, reason: 'save_failed', error: lastSaveError || 'ExternalChange' };
      }
      storage.setItem(WORLD_STORAGE_KEY, serialized);
      lastPersistedRaw = serialized;
      storageOk = true;
      lastSaveFailed = false;
      lastSaveError = null;
    } catch (err) {
      storageOk = false;
      reportSaveError(err);
      return { ok: false, reason: 'save_failed', error: lastSaveError || 'WriteError' };
    }
  }
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, draft);
  listeners.forEach((cb) => cb(state));
  return result;
}

export function resetWorldOnly() {
  // Only discard the live session once removal of the exact original succeeded.
  try {
    if (lastPersistedRaw === undefined) return reportSaveError({name:'StorageUnavailable'});
    const storage = window.localStorage;
    if (!checkRevision(storage)) return false;
    storage.removeItem(WORLD_STORAGE_KEY);
  } catch (err) {
    storageOk = false;
    return reportSaveError(err);
  }
  lastPersistedRaw = null;
  storageOk = true;
  state = createDefaultWorldState();
  persistBlockedReason = null;
  lastSaveFailed = false;
  lastSaveError = null;
  loadNotice = null;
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
