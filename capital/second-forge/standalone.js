// Standalone builds only. The campaign must earn its own real first receipt.
import forgeCss from '../forge/forge.css?inline';
import secondCss from './second-forge.css?inline';
import * as C from '../../docs/collab/gemini/world/src/craft-rules.js';
import { BRAN_FIRST_ORDER, expandRecipeToSlots } from '../../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics } from '../../docs/collab/gemini/world/src/forge-rules.js';
import {
  configureWorldProfile,
  getWorldState,
  loadWorldState,
} from '../../docs/collab/gemini/world/src/state.js';
import {
  closeEpilogue,
  commissionStage,
  deliverCommission,
  finishCommissionSword,
  signCommission,
  startCommission,
} from '../../docs/collab/gemini/world/src/bran-commission.js';
import {
  acceptTrial,
  createMaeveTrialGrant,
  getTrialStatus,
} from '../../docs/collab/gemini/world/src/second-commission.js';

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

export function startStandalone(storageKey) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: forgeCss + '\n' + secondCss }));

  configureWorldProfile({
    storageKey,
    areas: ['shop', 'capital', 'royal-hall', 'lamp-backroom'],
    shopSpawn: { x: 214, y: 494 },
  });
  loadWorldState();

  // Auto-bootstrap fresh standalone demo right at Maeve's grant point so player can play immediately
  if (!getTrialStatus().active && !getTrialStatus().settled) {
    completeRealBranThenGrantMaeve();
  }
}
