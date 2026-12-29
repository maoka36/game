// Task 10: Pure Read-Only Reaction & Echo Query Interface (`getReactions(world, journal, context)`).
// STRICT GUARANTEES:
//   - 100% pure read-only: NEVER mutates `world` or `journal`!
//   - Returns structured items: `{ reactionKey, npcId, eventId, action, emotionCandidates, line, once, evidence }`.
//   - Re-opening the page NEVER repeats one-time celebrations (filtered via `journal.seenReactions` + world already-seen proofs).
//   - Returns EMPTY `[]` when:
//       1) Scene is unrelated (`context.scene` does not host the NPC/event)
//       2) Request or candidate would leak future unreached plot (`spoilerGuard`)
//       3) Addressee / trustee (`context.npcId` or `context.trusteeId`) is unrelated to the event
//       4) Underlying world achievement is unverified (bare boolean flag without receipt + item + ledger)!

import { getShopDay } from './shop-facts.js';
import { verifyFirstPatrolSword } from './conditions.js';
import { getEventById, SIX_NEIGHBOR_EVENTS } from './events-catalog.js';
import { getEventRevisitDialogue } from './revisit.js';
import {
  appendUniqueBounded,
  ensureJournalStructure,
  JOURNAL_LIMITS,
} from './journal.js';
import { deepFreeze, isPlainObj, nonEmptyStrOrNull } from './utils.js';

export const REACTIONS_SCHEMA_VERSION = 'p01-reactions-v1';

// Topics that belong to later unreached chapters — must NEVER leak prematurely!
export const FUTURE_SPOILER_TOPICS = Object.freeze([
  'bell_clapper',
  'former_smith_rift',
  'star_chime_steel',
  'ash_outpost',
  'lava_rift',
  'mine_rescue_47',
  'royal_bell_commission',
  'armor_craft_unlock',
]);

const SPOILER_TEXT_PATTERNS = Object.freeze([
  '钟舌',
  '星鸣钢',
  '烬火裂谷',
  '四十七人',
  '灰烬前哨',
  '熔岩巨像',
  '前任掌柜断手',
]);

const NPC_ALLOWED_SCENES = Object.freeze({
  maeve: Object.freeze(['shop', 'lamp-backroom']),
  baker: Object.freeze(['shop', 'bakery-front']),
  bran: Object.freeze(['shop', 'capital']),
  nora: Object.freeze(['shop', 'capital', 'royal-hall']),
  eileen: Object.freeze(['shop', 'capital']),
  barkeep: Object.freeze(['shop', 'kettle-tavern']),
  greven: Object.freeze(['royal-hall', 'capital']),
});

function hasSpoilerLeak(line, world) {
  const txt = String(line || '');
  for (const pat of SPOILER_TEXT_PATTERNS) {
    if (txt.includes(pat)) return true;
  }
  if (!world?.forge?.armorUnlocked && txt.includes('胸甲配方')) return true;
  return false;
}

function makeReaction({
  reactionKey,
  npcId,
  eventId,
  sceneIds,
  trustees,
  action,
  emotionCandidates,
  line,
  once = false,
  evidence,
}) {
  return {
    reactionKey,
    npcId,
    eventId,
    sceneIds: [...sceneIds],
    trustees: [...new Set([npcId, ...(trustees || [])].filter(Boolean))],
    action,
    emotionCandidates: [...emotionCandidates],
    line,
    once: Boolean(once),
    evidence: {
      verified: true,
      ...evidence,
    },
  };
}

/**
 * Pure Read-Only Reaction Query (`getReactions(world, journal, context)`).
 * @param {object} world - Read-only world state snapshot
 * @param {object} journal - Read-only standalone P01 journal
 * @param {object} [context] - Optional filter: `{ scene, npcId, trusteeId, topic, includeAlreadySeen }`
 */
export function getReactions(world, journal, context = {}) {
  const w = isPlainObj(world) ? world : {};
  const j = isPlainObj(journal) ? journal : {};
  const ctx = isPlainObj(context) ? context : {};

  // Guard 1: If caller asks about a future spoiler topic not yet realized in world -> strictly return empty!
  const topic = nonEmptyStrOrNull(ctx.topic);
  if (topic && FUTURE_SPOILER_TOPICS.includes(topic)) {
    return deepFreeze([]);
  }

  const sceneFilter = nonEmptyStrOrNull(ctx.scene);
  const npcFilter = nonEmptyStrOrNull(ctx.npcId);
  const trusteeFilter = nonEmptyStrOrNull(ctx.trusteeId);
  const includeSeen = ctx.includeAlreadySeen === true;
  const seenSet = new Set(Array.isArray(j.seenReactions) ? j.seenReactions : []);

  const shopDay = getShopDay(w, j);
  const patrolCheck = verifyFirstPatrolSword(w);
  const candidates = [];

  // A) Verified First Patrol Sword one-time celebratory echoes (NEVER fire from bare flags; NEVER repeat once seen!)
  if (patrolCheck.ok) {
    const baseEvidence = {
      source: 'world_verified_order',
      orderId: patrolCheck.orderId,
      itemId: patrolCheck.itemId,
      ledgerId: patrolCheck.ledgerId,
      receiptNo: patrolCheck.receiptNo,
      buyerId: patrolCheck.buyerId,
      wielderId: patrolCheck.wielderId,
    };

    // Eileen: suppresses one-time celebration if already recorded in world.cityLife OR journal.seenReactions!
    const eileenAlreadySeenInWorld = Boolean(w.cityLife?.eileenSwordSeenItemId === patrolCheck.itemId);
    if (!eileenAlreadySeenInWorld) {
      candidates.push(makeReaction({
        reactionKey: `celebrate:eileen:first_patrol:${patrolCheck.itemId}`,
        npcId: 'eileen',
        eventId: 'milestone-first-patrol-sword',
        sceneIds: ['shop', 'capital'],
        trustees: ['eileen', 'hark'],
        action: 'draw_and_check_maker_mark',
        emotionCandidates: ['calm_appreciation', 'steady'],
        line: `这把「${patrolCheck.itemName || '巡防剑'}」我佩着巡完一圈了，${patrolCheck.feel.summary}`,
        once: true,
        evidence: baseEvidence,
      }));
    }

    // Maeve: backroom rack tag confirmation (suppresses celebration if rack already checked!)
    const rackAlreadyChecked = Boolean(w.cityLife?.rackCheckedItemId === patrolCheck.itemId);
    if (!rackAlreadyChecked) {
      candidates.push(makeReaction({
        reactionKey: `celebrate:maeve:first_patrol:${patrolCheck.itemId}`,
        npcId: 'maeve',
        eventId: 'milestone-first-patrol-sword',
        sceneIds: ['lamp-backroom', 'shop'],
        trustees: ['maeve', 'hark'],
        action: 'align_wooden_rack_tag',
        emotionCandidates: ['relieved_smile', 'practical'],
        line: `首单巡防剑挂签已按收据 ${patrolCheck.receiptNo} 上架，后屋这笔垫款算真正落稳了。`,
        once: true,
        evidence: baseEvidence,
      }));
    }

    // Baker: warm morning bread acknowledgment (only after verified delivery; once!)
    candidates.push(makeReaction({
      reactionKey: `celebrate:baker:first_patrol:${patrolCheck.itemId}`,
      npcId: 'baker',
      eventId: 'milestone-first-patrol-sword',
      sceneIds: ['bakery-front', 'shop'],
      trustees: ['baker', 'maeve'],
      action: 'set_labeled_bread_bag',
      emotionCandidates: ['warm_welcome', 'cheerful'],
      line: '听梅芙说七号铺的首单交成了，早班小麦面包给你留了温热的一包。',
      once: true,
      evidence: baseEvidence,
    }));

    // Greven: grounded acknowledgment — NEVER invents waitlist pencil mark if register is plain!
    candidates.push(makeReaction({
      reactionKey: `celebrate:greven:first_patrol:${patrolCheck.itemId}`,
      npcId: 'greven',
      eventId: 'milestone-first-patrol-sword',
      sceneIds: ['royal-hall'],
      trustees: ['greven'],
      action: shopDay.roomDisplays.registerState === 'pencilled' ? 'tap_pencil_margin' : 'nod_across_counter',
      emotionCandidates: ['measured_nod', 'cautious_respect'],
      line: shopDay.roomDisplays.registerState === 'pencilled'
        ? `候补簿边那行铅笔字我没擦，你替互助会交出的「${patrolCheck.itemName || '巡防剑'}」城防那边认账。`
        : `未曾来候补簿留名，但城防回话说七号铺交出的「${patrolCheck.itemName || '巡防剑'}」货真价实。`,
      once: true,
      evidence: {
        ...baseEvidence,
        registerState: shopDay.roomDisplays.registerState,
      },
    }));
  }

  // B) Verified Follow-up Deposit Settled echo (Maeve only; strictly anchored to real deposit-order receipt!)
  const depOrder = shopDay.verifiedOrders['order-small-guild-deposit-01'];
  if (depOrder?.verified) {
    candidates.push(makeReaction({
      reactionKey: `celebrate:maeve:followup_settled:${depOrder.itemId}`,
      npcId: 'maeve',
      eventId: 'milestone-followup-deposit-settled',
      sceneIds: ['lamp-backroom', 'shop'],
      trustees: ['maeve', 'hark'],
      action: 'close_deposit_ledger_line',
      emotionCandidates: ['proud_calm', 'trust'],
      line: `续单「${depOrder.itemName || '精钢护卫剑'}」（收据 ${depOrder.receiptNo}）结清入册了，首单挂签仍原样留着。`,
      once: true,
      evidence: {
        source: 'world_verified_order',
        orderId: depOrder.orderId,
        itemId: depOrder.itemId,
        ledgerId: depOrder.ledgerId,
        receiptNo: depOrder.receiptNo,
        buyerId: depOrder.buyerId,
        wielderId: depOrder.wielderId,
      },
    }));
  }

  // C) Neighbor Events (6 events) — Settled / Deferred / Declined grounded echoes
  const eventsMap = isPlainObj(j.events) ? j.events : {};
  for (const ev of SIX_NEIGHBOR_EVENTS) {
    const rec = isPlainObj(eventsMap[ev.eventId]) ? eventsMap[ev.eventId] : null;
    if (!rec) continue;
    const rev = getEventRevisitDialogue(w, j, ev.eventId);
    if (!rev || rev.lines.length === 0) continue;

    if (rec.status === 'settled') {
      const settlementKey = rec.settlementKey || `${ev.eventId}:once`;
      const settlement = isPlainObj(j.settlements?.[settlementKey]) ? j.settlements[settlementKey] : null;
      if (!settlement) continue; // refuse unbacked settled flag!

      const actionByNpc = {
        baker: 'wave_with_oven_peel',
        nora: 'hand_back_brass_ruler',
        barkeep: 'steady_copper_kettle',
        bran: 'tap_signboard_nail',
        eileen: 'sheathe_checked_blade',
        maeve: 'latch_copper_tag_box',
      };
      const emotionsByNpc = {
        baker: ['warm_neighborly', 'relaxed'],
        nora: ['brisk_grateful', 'focused'],
        barkeep: ['steady_relief', 'friendly'],
        bran: ['hearty_nod', 'reliable'],
        eileen: ['composed_respect', 'steady'],
        maeve: ['grounded_trust', 'practical'],
      };

      candidates.push(makeReaction({
        reactionKey: `celebrate:evt:${settlementKey}`,
        npcId: ev.npcId,
        eventId: ev.eventId,
        sceneIds: ev.sceneIds || NPC_ALLOWED_SCENES[ev.npcId] || ['shop'],
        trustees: [ev.npcId],
        action: actionByNpc[ev.npcId] || 'neighbor_nod',
        emotionCandidates: emotionsByNpc[ev.npcId] || ['calm'],
        line: rev.lines[0],
        once: true, // Settled celebration plays once; re-opening page does NOT repeat celebration!
        evidence: {
          source: 'journal_settlement',
          journalEventId: ev.eventId,
          settlementKey,
          choiceId: rec.choiceId,
          settledDay: rec.settledDay,
        },
      }));
    } else if (rec.status === 'deferred') {
      candidates.push(makeReaction({
        reactionKey: `quiet:evt:${ev.eventId}:deferred:d${rec.deferredDay || 1}`,
        npcId: ev.npcId,
        eventId: ev.eventId,
        sceneIds: ev.sceneIds || NPC_ALLOWED_SCENES[ev.npcId] || ['shop'],
        trustees: [ev.npcId],
        action: 'patient_wait_nod',
        emotionCandidates: ['patient', 'calm'],
        line: rev.lines[0],
        once: false,
        evidence: {
          source: 'journal_defer',
          journalEventId: ev.eventId,
          deferredDay: rec.deferredDay,
        },
      }));
    } else if (rec.status === 'declined') {
      candidates.push(makeReaction({
        reactionKey: `quiet:evt:${ev.eventId}:declined:d${rec.declinedDay || 1}`,
        npcId: ev.npcId,
        eventId: ev.eventId,
        sceneIds: ev.sceneIds || NPC_ALLOWED_SCENES[ev.npcId] || ['shop'],
        trustees: [ev.npcId],
        action: 'polite_step_back',
        emotionCandidates: ['understanding', 'neutral'],
        line: rev.lines[0],
        once: true, // Decline acknowledgment does not spam on every reload
        evidence: {
          source: 'journal_decline',
          journalEventId: ev.eventId,
          choiceId: rec.choiceId,
          declinedDay: rec.declinedDay,
        },
      }));
    }
  }

  // Filter strictly by: no spoiler leak, no repeated celebration, matching scene, matching NPC, matching trustee!
  const filtered = candidates
    .filter((r) => !hasSpoilerLeak(r.line, w))
    .filter((r) => includeSeen || !r.once || !seenSet.has(r.reactionKey))
    .filter((r) => !sceneFilter || r.sceneIds.includes(sceneFilter))
    .filter((r) => !npcFilter || r.npcId === npcFilter)
    .filter((r) => !trusteeFilter || r.trustees.includes(trusteeFilter))
    .map((r) => ({
      reactionKey: r.reactionKey,
      npcId: r.npcId,
      eventId: r.eventId,
      action: r.action,
      emotionCandidates: r.emotionCandidates,
      line: r.line,
      once: r.once,
      evidence: r.evidence,
    }));

  return deepFreeze(filtered);
}

/**
 * Pure helper for callers/UI to mark shown one-time reactions in the standalone journal
 * so re-opening the page NEVER repeats celebrations!
 */
export function markReactionsSeen(journal, reactions) {
  const j = ensureJournalStructure(journal);
  if (!Array.isArray(reactions) || reactions.length === 0) return j;
  for (const r of reactions) {
    if (isPlainObj(r) && r.once === true && nonEmptyStrOrNull(r.reactionKey)) {
      j.seenReactions = appendUniqueBounded(j.seenReactions, r.reactionKey, JOURNAL_LIMITS.MAX_SEEN_REACTIONS);
    }
  }
  return j;
}
