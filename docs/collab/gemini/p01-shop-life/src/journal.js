// Versioned Standalone Shop-Life Journal Schema (`p01-shop-journal`, schemaVersion = 2).
// STRICT ISOLATION:
//   - NEVER reads or writes formal browser storage keys (`forge_world_v01`, `gemini_world_v1`, `forge-squad-v1`, `gemini_feather_proto_v1`).
//   - Core functions are 100% pure & JSON-serializable (no DOM, no localStorage, no wall-clock progression).
//   - Bounded log & idempotency buffers guarantee predictable size over long play and 1,000-seed fuzz tests.

import { deepClone, isPlainObj, nonEmptyStrOrNull } from './utils.js';

export const SHOP_JOURNAL_SCHEMA_VERSION = 2;
export const SHOP_JOURNAL_ID = 'p01-shop-journal';

// Strictly isolated key ONLY for the standalone touch demo (never touches real game keys!)
export const SHOP_JOURNAL_DEMO_STORAGE_KEY = 'gemini_p01_shop_journal_demo_v2';
export const FORBIDDEN_REAL_STORAGE_KEYS = Object.freeze([
  'forge_world_v01',
  'gemini_world_v1',
  'forge-squad-v1',
  'gemini_feather_proto_v1',
]);

export const JOURNAL_LIMITS = Object.freeze({
  MAX_LOG_ENTRIES: 96,
  MAX_COMMITTED_OPS: 128,
  MAX_SEEN_REACTIONS: 128,
  MAX_DAY_SUMMARIES: 32,
  MAX_NOTES: 64,
  MAX_SERIALIZED_BYTES: 48 * 1024,
});

export function createShopJournal(opts = {}) {
  const seed = Number.isInteger(opts.seed) && opts.seed > 0 ? opts.seed : 202601;
  return {
    journalId: SHOP_JOURNAL_ID,
    schemaVersion: SHOP_JOURNAL_SCHEMA_VERSION,
    seed,
    dayNumber: 1,
    phase: 'opening', // 'opening' | 'open' | 'closed'
    actionSeq: 0,
    quietMorningConsumedDays: [],
    // Offers materialized deterministically for the current dayNumber
    dailyOffers: {
      dayNumber: 0,
      eventIds: [],
    },
    // Map of eventId -> { eventId, status, choiceId, acceptedDay, deferredDay, settledDay, declinedDay, revisitCount, metadata }
    events: {},
    // Single-owner physical custody records (baker peel, maeve tag box, etc.) — preserved across days!
    custody: {},
    // Single-copy borrowed tools/items (shop brass ruler lent to Nora, etc.) — preserved across days!
    loans: {},
    // Mirror of cross-day carry-over snapshots recorded on closeDay (for audit/reconciliation; world remains source of truth)
    carryOverSnapshots: [],
    // Shop-side notes & narrative echoes (separate from world.notebook so we never mutate world!)
    notes: [],
    // One-time reaction keys already shown (prevents repeated celebrations on page reload!)
    seenReactions: [],
    // Idempotency keys for accept/defer/decline/settle/closeDay
    committedOps: [],
    // Settlement registry keyed by settlementKey (`${eventId}@day${n}` or `${eventId}:once`) for strict unique settlement
    settlements: {},
    // Bounded event log
    log: [],
    // Closed-day summaries
    daySummaries: [],
    // Characters visited inside isolated shop-life beats (e.g. baker / barkeep)
    visitedNpcs: {},
    // Tracked world deposit status mirror for refund reconciliation
    depositMirror: {
      status: 'none', // 'none' | 'held' | 'refunded' | 'settled'
      ledgerId: null,
      refundLedgerId: null,
      amount: 0,
      lastSeenDay: 1,
    },
  };
}

export function appendBounded(arr, item, maxLen) {
  const next = Array.isArray(arr) ? [...arr, item] : [item];
  if (next.length > maxLen) {
    return next.slice(next.length - maxLen);
  }
  return next;
}

export function appendUniqueBounded(arr, value, maxLen) {
  const list = Array.isArray(arr) ? [...arr] : [];
  if (!list.includes(value)) list.push(value);
  if (list.length > maxLen) {
    return list.slice(list.length - maxLen);
  }
  return list;
}

export function pushJournalLog(journal, entry) {
  const seq = (Number.isInteger(journal.actionSeq) ? journal.actionSeq : 0) + 1;
  journal.actionSeq = seq;
  journal.log = appendBounded(
    journal.log,
    {
      seq,
      day: journal.dayNumber,
      ...entry,
    },
    JOURNAL_LIMITS.MAX_LOG_ENTRIES
  );
  return seq;
}

export function cloneJournal(journal) {
  if (!isPlainObj(journal)) return createShopJournal();
  return deepClone(journal);
}

export function ensureJournalStructure(journal) {
  const base = createShopJournal({ seed: isPlainObj(journal) ? journal.seed : undefined });
  if (!isPlainObj(journal)) return base;
  const out = deepClone(journal);
  out.journalId = SHOP_JOURNAL_ID;
  out.schemaVersion = SHOP_JOURNAL_SCHEMA_VERSION;
  out.seed = Number.isInteger(out.seed) && out.seed > 0 ? out.seed : base.seed;
  out.dayNumber = Number.isInteger(out.dayNumber) && out.dayNumber >= 1 ? out.dayNumber : 1;
  out.phase = ['opening', 'open', 'closed'].includes(out.phase) ? out.phase : 'opening';
  out.actionSeq = Number.isInteger(out.actionSeq) && out.actionSeq >= 0 ? out.actionSeq : 0;
  out.quietMorningConsumedDays = Array.isArray(out.quietMorningConsumedDays)
    ? [...new Set(out.quietMorningConsumedDays.filter((d) => Number.isInteger(d) && d >= 1))]
    : [];
  out.dailyOffers = isPlainObj(out.dailyOffers)
    ? {
      dayNumber: Number.isInteger(out.dailyOffers.dayNumber) ? out.dailyOffers.dayNumber : 0,
      eventIds: Array.isArray(out.dailyOffers.eventIds)
        ? out.dailyOffers.eventIds.filter((s) => typeof s === 'string' && s.length > 0)
        : [],
    }
    : base.dailyOffers;
  out.events = isPlainObj(out.events) ? out.events : {};
  out.custody = isPlainObj(out.custody) ? out.custody : {};
  out.loans = isPlainObj(out.loans) ? out.loans : {};
  out.carryOverSnapshots = Array.isArray(out.carryOverSnapshots)
    ? out.carryOverSnapshots.slice(-JOURNAL_LIMITS.MAX_DAY_SUMMARIES)
    : [];
  out.notes = Array.isArray(out.notes) ? out.notes.slice(-JOURNAL_LIMITS.MAX_NOTES) : [];
  out.seenReactions = Array.isArray(out.seenReactions)
    ? [...new Set(out.seenReactions.filter((x) => nonEmptyStrOrNull(x)))].slice(-JOURNAL_LIMITS.MAX_SEEN_REACTIONS)
    : [];
  out.committedOps = Array.isArray(out.committedOps)
    ? [...new Set(out.committedOps.filter((x) => nonEmptyStrOrNull(x)))].slice(-JOURNAL_LIMITS.MAX_COMMITTED_OPS)
    : [];
  out.settlements = isPlainObj(out.settlements) ? out.settlements : {};
  out.log = Array.isArray(out.log) ? out.log.slice(-JOURNAL_LIMITS.MAX_LOG_ENTRIES) : [];
  out.daySummaries = Array.isArray(out.daySummaries)
    ? out.daySummaries.slice(-JOURNAL_LIMITS.MAX_DAY_SUMMARIES)
    : [];
  out.visitedNpcs = isPlainObj(out.visitedNpcs) ? out.visitedNpcs : {};
  out.depositMirror = isPlainObj(out.depositMirror)
    ? {
      status: ['none', 'held', 'refunded', 'settled'].includes(out.depositMirror.status) ? out.depositMirror.status : 'none',
      ledgerId: nonEmptyStrOrNull(out.depositMirror.ledgerId),
      refundLedgerId: nonEmptyStrOrNull(out.depositMirror.refundLedgerId),
      amount: Number.isFinite(out.depositMirror.amount) ? Math.max(0, out.depositMirror.amount) : 0,
      lastSeenDay: Number.isInteger(out.depositMirror.lastSeenDay) && out.depositMirror.lastSeenDay >= 1
        ? out.depositMirror.lastSeenDay
        : out.dayNumber,
    }
    : base.depositMirror;
  return out;
}
