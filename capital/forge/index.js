// The first story and the bench, joined to the real save. Every step here is safe to repeat or interrupt.
import * as C from '../../docs/collab/gemini/world/src/craft-rules.js';
import { getWorldState } from '../../docs/collab/gemini/world/src/state.js';
import { BRAN_FIRST_ORDER } from '../../docs/collab/gemini/world/src/forge-data.js';
import { closeEpilogue, commissionMetrics, commissionStage, deliverCommission, finishCommissionSword, saveCommissionCraft, signCommission, startCommission } from '../../docs/collab/gemini/world/src/bran-commission.js';
import { openBench } from './bench.js';
import { peopleReady } from './people.js';
import { loadScenes, playEnding, playOpening } from './scenes.js';

export { openBench };
const BRAN = { id: 'bran', name: '布兰' };

// Wishes as they stood when the sword was finished, read back from the sword itself.
function wishesFor(item) {
  const [sharp, tough, weight] = C.wishesOf(commissionMetrics(), BRAN_FIRST_ORDER, item.profileId);
  return [{ ...sharp, ok: item.sharpness >= sharp.goal }, { ...tough, ok: item.toughness >= tough.goal }, { ...weight, ok: true }];
}

// New saves walk straight in. A finished sword or a half-told ending always resumes.
// An older save meets Bran only when the player talks to him.
export function createStory(art, { guildEnding = false } = {}) {
  let running = false;
  return function story(s, { onDone, asked = false }) {
    const stage = commissionStage(s), fresh = !s.smith.licensed;
    if (running) return true;
    if (!['none', 'forging', 'ready', 'epilogue'].includes(stage)) return false;
    if (!asked && !fresh && !['ready', 'epilogue'].includes(stage)) return false;
    running = true;
    const leave = first => { running = false; onDone(first); };
    (async () => {
      await Promise.all([peopleReady(), loadScenes(art)]);
      if (s.settings.skipAnim) startCommission();
      if (commissionStage(getWorldState()) === 'none') await new Promise(done => playOpening({ gender: getWorldState().smith.gender, short: !fresh, onDone: done }));
      startCommission();
      if (commissionStage(getWorldState()) === 'forging') { if (!await forgeForBran(fresh)) return leave(false); }
      const now = getWorldState(), item = now.items[now.bran.commission.itemId], at = commissionStage(now);
      await new Promise(done => playEnding({
        guildEnding, item, wishes: wishesFor(item), from: at === 'epilogue' ? 'epilogue' : 'trial', smith: now.smith,
        onMark: signCommission, onPay: async () => { deliverCommission(); }, onDone: done,
      }));
      closeEpilogue();
      leave(!asked);
    })();
    return true;
  };
}
function forgeForBran(fresh) {
  return new Promise(done => {
    const metrics = commissionMetrics(), kept = getWorldState().bran.commission.craft;
    const craft = C.validCraft(kept) ? structuredClone(kept) : C.newCraft({ metrics, profileId: BRAN_FIRST_ORDER.profileId, seed: Date.now() & 0x7fffffff, easy: true, luck: 0, handle: BRAN_FIRST_ORDER.preferredHandle });
    const bench = openBench({
      craft, metrics, order: BRAN_FIRST_ORDER, client: BRAN, first: true, opened: !!kept, save: saveCommissionCraft,
      commit(c) { const r = finishCommissionSword(c); return r.ok ? { ...r, item: getWorldState().items[r.itemId] } : r; },
      done: () => done(true),
      exit: fresh ? null : { keep() { bench.close(); done(false); } },
    });
  });
}
