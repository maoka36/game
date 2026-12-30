// Standalone playable & test entry for `capital/second-forge/` (uses isolated storage key `forge_second_demo_v1`).
import forgeCss from '../forge/forge.css?inline';
import secondCss from './second-forge.css?inline';
import * as C from '../../docs/collab/gemini/world/src/craft-rules.js';
import { BRAN_FIRST_ORDER, expandRecipeToSlots } from '../../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics } from '../../docs/collab/gemini/world/src/forge-rules.js';
import {
  WORLD_STORAGE_KEY,
  configureWorldProfile,
  getWorldState,
  loadWorldState,
  verifyCashInvariant,
} from '../../docs/collab/gemini/world/src/state.js';
import {
  closeEpilogue,
  commissionStage,
  deliverCommission,
  finishCommissionSword,
  signCommission,
  startCommission,
} from '../../docs/collab/gemini/world/src/bran-commission.js';
import { applyItemDestination } from '../../docs/collab/gemini/world/src/forge-tx.js';
import {
  acceptTrial,
  createMaeveTrialGrant,
  getTrialStatus,
} from '../../docs/collab/gemini/world/src/second-commission.js';
import { mountSecondForge } from './index.js';

document.head.append(Object.assign(document.createElement('style'), { textContent: forgeCss + '\n' + secondCss }));

configureWorldProfile({
  storageKey: 'forge_second_demo_v1',
  areas: ['shop', 'capital', 'royal-hall', 'lamp-backroom'],
  shopSpawn: { x: 214, y: 494 },
});
loadWorldState();

let writeFailArmed = false;
const origSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function patchedSetItem(k, v) {
  if (writeFailArmed && k === WORLD_STORAGE_KEY) {
    writeFailArmed = false;
    throw new DOMException('Simulated QuotaExceededError', 'QuotaExceededError');
  }
  return origSetItem.call(this, k, v);
};

function completeRealBranThenGrantMaeve() {
  const s = getWorldState();
  if (commissionStage(s) === 'none') {
    startCommission();
    const metrics = computeBilletMetrics(expandRecipeToSlots(BRAN_FIRST_ORDER.suppliedCounts));
    const c = C.newCraft({ metrics, profileId: BRAN_FIRST_ORDER.profileId, seed: 19, easy: false, handle: 'leather', luck: 0 });
    while (c.up.length) C.skim(c, 0);
    C.pour(c);
    for (let i = 0; i < 36 && C.fitOf(c) < 88; i++) {
      if (c.heat < 0.25) C.reheat(c);
      const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
      const k = d.indexOf(Math.max(...d));
      C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
    }
    C.quenchBlade(c);
    const edgeStart = [...c.edge];
    for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, edgeStart);
    C.startFit(c, metrics);
    for (const x of [0, 0, 0]) C.dropPart(c, x);
    finishCommissionSword(c);
    signCommission(0, '莱恩');
    deliverCommission();
    closeEpilogue();
  }
  return acceptTrial({ grant: createMaeveTrialGrant({ grantedBy: 'maeve', scene: 'lamp-backroom' }) });
}

// Auto-bootstrap fresh standalone demo right at Maeve's grant point so player can play immediately
if (!getTrialStatus().active && !getTrialStatus().settled) {
  completeRealBranThenGrantMaeve();
}

const mountEl = document.getElementById('sf-mount');
const settledLog = [];

const ctrl = mountSecondForge(mountEl, {
  allowCrossCheckPanel: true,
  onSettled(facts, payload) {
    settledLog.push({ facts, paidGold: payload.paidGold, receiptNo: payload.receiptNo });
    updateHarnessReadout();
  },
  onStateChange() {
    updateHarnessReadout();
  },
});

const harnessEl = document.getElementById('sf-harness-readout');
function updateHarnessReadout() {
  if (!harnessEl) return;
  const s = getWorldState();
  const st = getTrialStatus(s);
  const cash = verifyCashInvariant();
  harnessEl.textContent = JSON.stringify({
    storageKey: WORLD_STORAGE_KEY,
    gold: s.gold,
    cashOk: cash.ok,
    materials: { iron: s.materials.iron, steel: s.materials.steel },
    warehouse: { iron: s.warehouseMaterials.iron, steel: s.warehouseMaterials.steel },
    stage: st.stage,
    itemId: st.itemId,
    receiptNo: st.receiptNo,
    ledgerId: st.ledgerId,
    crossCheck: st.crossCheck,
    settledCallbacks: settledLog.length,
    writeFailArmed,
    starterOwner: s.items['sw-starter-01']?.owner,
  }, null, 2);
}

document.getElementById('h-equip-swap')?.addEventListener('click', () => {
  applyItemDestination('sw-shelf-pref', 'equip:smith');
  ctrl.refresh();
  updateHarnessReadout();
});
document.getElementById('h-arm-fail')?.addEventListener('click', () => {
  writeFailArmed = true;
  updateHarnessReadout();
});
document.getElementById('h-reset')?.addEventListener('click', () => {
  localStorage.removeItem(WORLD_STORAGE_KEY);
  location.reload();
});

// Read-only test hook matching capital conventions (ZERO state mutators exposed!)
globalThis.__SECOND_FORGE_TEST__ = {
  getStorageKey: () => WORLD_STORAGE_KEY,
  getSnapshot: () => {
    const s = getWorldState();
    return {
      gold: s.gold,
      materials: { ...s.materials },
      warehouseMaterials: { ...s.warehouseMaterials },
      bag: structuredClone(s.bag),
      items: structuredClone(s.items),
      receipts: structuredClone(s.receipts),
      ledger: structuredClone(s.ledger),
      cashCheck: verifyCashInvariant(),
      trial: getTrialStatus(s),
      settledCallbacks: settledLog.length,
    };
  },
};

updateHarnessReadout();
document.getElementById('load')?.remove();
