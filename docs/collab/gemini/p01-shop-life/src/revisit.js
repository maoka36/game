// Task 8: Grounded Revisit Dialogue & Choice-Difference Resolver.
// STRICT GUARANTEES:
//   - Single dialogue node NEVER exceeds 2 short lines (`lines.length <= 2`).
//   - Choice differences produce genuinely distinct revisit text (e.g., accept choice A vs accept choice B vs defer vs decline).
//   - Never leaks future story plot, never fabricates unvisited NPC encounters (e.g. Nora's lamp map if not drawn),
//     and never adds romance, forced combat, forced guild membership, or world-lore conclusions.

import { getEventById } from './events-catalog.js';
import { getShopDay } from './shop-facts.js';
import { verifyFirstPatrolSword } from './conditions.js';
import { deepFreeze, isPlainObj } from './utils.js';

export const MAX_LINES_PER_NODE = 2;

export function getEventRevisitDialogue(world, journal, eventId, opts = {}) {
  const ev = getEventById(eventId, opts.catalog);
  if (!ev) return null;
  const shopDay = getShopDay(world, journal);
  const rec = isPlainObj(journal?.events?.[eventId]) ? journal.events[eventId] : null;
  const status = rec?.status || 'unstarted';
  const choiceId = rec?.choiceId || null;

  let branchKey = 'opening';
  let lines = [...(ev.dialogue?.opening || [])];

  if (status === 'settled' || status === 'accepted') {
    const byChoice = ev.dialogue?.revisitByChoice || {};
    if (choiceId && Array.isArray(byChoice[choiceId])) {
      branchKey = choiceId;
      lines = [...byChoice[choiceId]];
    }
    // Grounded dynamic enhancement for Eileen using real verified sword feel (Task 7 + 8)
    if (eventId === 'evt-eileen-patrol-check' && status === 'settled') {
      const check = verifyFirstPatrolSword(world);
      if (check.ok && check.feel?.hasSpecificFeel) {
        lines = [
          lines[0] || '艾琳：巡防剑核过印记后趁手不少。',
          `艾琳：${check.feel.summary}`,
        ];
      }
    }
    // Grounded dynamic enhancement for Nora: ONLY mention lamp sketch if `noraDrawnMap === true`!
    if (eventId === 'evt-nora-ink-measure' && status === 'settled' && shopDay.seenCharacters.nora.drewMap) {
      lines = [
        lines[0],
        '诺拉：对了，上回退单背面画的小灯巷口你早摸熟了吧，这回门牌尺码也没画歪！',
      ];
    }
  } else if (status === 'deferred') {
    branchKey = 'deferred';
    lines = [...(ev.dialogue?.revisitByChoice?.deferred || ['先记在心上，得空再聊。'])];
  } else if (status === 'declined') {
    branchKey = 'declined';
    lines = [...(ev.dialogue?.revisitByChoice?.declined || ['明白，不打扰你忙正经活。'])];
  }

  // Hard cap: max 2 short lines per dialogue node (Task 8!)
  const capped = lines.slice(0, MAX_LINES_PER_NODE);

  return deepFreeze({
    eventId: ev.eventId,
    npcId: ev.npcId,
    npcName: ev.npcName,
    status,
    choiceId,
    branchKey,
    lineCount: capped.length,
    lines: capped,
  });
}
