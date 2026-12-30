import { startStandalone } from './standalone.js';
import { mountSecondForge } from './index.js';
import { getTrialStatus } from '../../docs/collab/gemini/world/src/second-commission.js';
import { applyItemDestination } from '../../docs/collab/gemini/world/src/forge-tx.js';
import {
  WORLD_STORAGE_KEY, getWorldState, verifyCashInvariant,
} from '../../docs/collab/gemini/world/src/state.js';

startStandalone('forge_second_demo_v1');

let writeFailArmed = false;
const origSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function patchedSetItem(k, v) {
  if (writeFailArmed && k === WORLD_STORAGE_KEY) {
    writeFailArmed = false;
    throw new DOMException('Simulated QuotaExceededError', 'QuotaExceededError');
  }
  return origSetItem.call(this, k, v);
};

const mountEl = document.getElementById('sf-mount');
const settledLog = [];

const ctrl = mountSecondForge(mountEl, {
  reviewTools: true,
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
