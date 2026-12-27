// Prototype-only shared state & safe storage (never reads/writes the main game's save keys).
const STORAGE_KEY = 'gemini_feather_proto_v1';

export const DEFAULT_MAKER_MARK = '燕羽炉印';

export function createInitialState() {
  return {
    scene: 'feather-order',
    subTab: null, // Restores exact sub-view on reload (e.g., 'repair', 'bridge', 'license', 'ledger')
    receiptOpen: false, // Restores open receipt modal on reload without re-paying (G21)
    smith: {
      gender: 0, // 0 male (莱恩), 1 female (艾拉)
      name: '莱恩',
      maleName: '莱恩',
      femaleName: '艾拉',
      malePage: 0,
      femalePage: 0,
      licensed: false,
      makerMark: DEFAULT_MAKER_MARK,
      signboardHung: false,
    },
    demoGold: 80, // 试玩演示初始金币（仅原型内模拟）
    guildRank: 'D', // D -> C -> B
    reduceFlash: false,
    skipAnim: false,
    // Shared single delivery record across all scenes (null when no deal closed)
    deliveryRecord: null,
    // Track Bran's opening repair separately from Lea's custom order (G14)
    branRepairRecord: null,
    // Custom forged swords created in Batch 3 workbench (G09-G12)
    forgedItems: [],
    // West Bridge route & outcome state (G07-G08)
    bridge: {
      route: null, // 'lea' | 'bran'
      cleared: false,
      ropeCut: false,
      guardRepaired: false,
      retryCount: 0,
    },
    // Meadow & Windmill Village journey (G15)
    village: {
      miraSigned: false,
      windmillRunning: false,
      steelReceived: false,
      safeTipShown: false,
    },
    // Batch 1 specific playtest state
    feather: {
      selectedCaseId: 'plain',
      soldCaseIds: [],
      slipFlipped: false,
    },
    // Batch 5 backpack & map demo state
    bagDemo: {
      capacity: 12,
      page: 0,
      slots: [],
      safeSlot: null,
      groundDrops: [],
      equippedWeapon: null,
      soldHistory: [],
    },
    mapDemo: {
      visited: ['capital'],
      bridgeOpen: false,
      mineClueFound: false,
      ledgerReviewed: false,
    },
  };
}

let state = createInitialState();
let storageAvailable = true;
const listeners = new Set();

function safeReadStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageAvailable = false;
      return null;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    storageAvailable = false;
    return null;
  }
}

function safeWriteStorage(next) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageAvailable = false;
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    storageAvailable = true;
    return true;
  } catch {
    storageAvailable = false;
    return false;
  }
}

function safeClearStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    storageAvailable = false;
  }
}

function deepMerge(base, patch) {
  if (!patch || typeof patch !== 'object') return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const key of Object.keys(patch)) {
    const val = patch[key];
    if (val && typeof val === 'object' && !Array.isArray(val) && base[key] && typeof base[key] === 'object' && !Array.isArray(base[key])) {
      out[key] = deepMerge(base[key], val);
    } else if (val !== undefined) {
      out[key] = val;
    }
  }
  return out;
}

export function loadState() {
  const saved = safeReadStorage();
  if (saved) {
    state = deepMerge(createInitialState(), saved);
  } else {
    state = createInitialState();
  }
  return state;
}

export function getState() {
  return state;
}

export function isStorageAvailable() {
  return storageAvailable;
}

export function updateState(mutator) {
  mutator(state);
  safeWriteStorage(state);
  listeners.forEach((fn) => fn(state));
  return state;
}

export function resetAllState() {
  state = createInitialState();
  safeClearStorage();
  listeners.forEach((fn) => fn(state));
  return state;
}

export function resetFeatherOrderOnly() {
  updateState((s) => {
    if (s.deliveryRecord && s.deliveryRecord.paidGold) {
      s.demoGold = Math.max(80, s.demoGold - s.deliveryRecord.paidGold);
    }
    s.deliveryRecord = null;
    s.feather.selectedCaseId = 'plain';
    s.feather.soldCaseIds = [];
    s.bridge.route = null;
    s.bridge.cleared = false;
    s.bridge.ropeCut = false;
    s.bridge.guardRepaired = false;
  });
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getStorageKey() {
  return STORAGE_KEY;
}
