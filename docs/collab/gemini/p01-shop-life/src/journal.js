// Task 9: Versioned Standalone Shop-Life Journal (`p01-shop-journal`, schemaVersion = 2).
// STRICT ISOLATION:
//   - NEVER reads or writes formal browser storage keys (`forge_world_v01`, `gemini_world_v1`, `forge-squad-v1`, `gemini_feather_proto_v1`).
//   - Core functions are 100% pure & JSON-serializable (no DOM, no localStorage, no wall-clock progression).
//   - Covers: legacy v0/v1 migration, corrupted JSON/empty-string protection, future/foreign version read-only fallback,
//     duplicate-event deduplication, Day 2+ continuation, cross-day unfinished carryover, and deposit-refund reconciliation.

import { deepClone, deepFreeze, isPlainObj, nonEmptyStrOrNull, utf8ByteLength } from './utils.js';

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

/** Guard helper guaranteeing demo/adapter callers NEVER touch a real browser save key. */
export function assertIsolatedStorageKey(storageKey) {
  const key = nonEmptyStrOrNull(storageKey);
  if (!key) {
    throw new Error('Storage key must be a non-empty string');
  }
  if (FORBIDDEN_REAL_STORAGE_KEYS.includes(key)) {
    throw new Error(`Forbidden real browser save key: ${key}`);
  }
  return key;
}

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
    dailyOffers: {
      dayNumber: 0,
      eventIds: [],
    },
    events: {},
    custody: {},
    loans: {},
    carryOverSnapshots: [],
    notes: [],
    seenReactions: [],
    committedOps: [],
    settlements: {},
    log: [],
    daySummaries: [],
    visitedNpcs: {},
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

function deduplicateNotes(notes) {
  if (!Array.isArray(notes)) return [];
  const seen = new Set();
  const out = [];
  for (const n of notes) {
    if (!isPlainObj(n)) continue;
    const text = nonEmptyStrOrNull(n.text);
    if (!text) continue;
    const id = nonEmptyStrOrNull(n.id) || `note-auto-${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      day: Number.isInteger(n.day) && n.day >= 1 ? n.day : 1,
      npcId: nonEmptyStrOrNull(n.npcId),
      eventId: nonEmptyStrOrNull(n.eventId),
      text,
    });
  }
  return out.slice(-JOURNAL_LIMITS.MAX_NOTES);
}

function deduplicateLog(logEntries) {
  if (!Array.isArray(logEntries)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of logEntries) {
    if (!isPlainObj(entry)) continue;
    const seq = Number.isInteger(entry.seq) ? entry.seq : null;
    const action = nonEmptyStrOrNull(entry.action) || 'event';
    const eventId = nonEmptyStrOrNull(entry.eventId) || '';
    const key = seq !== null ? `seq:${seq}:${action}:${eventId}` : `idx:${out.length}:${action}:${eventId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(deepClone(entry));
  }
  return out.slice(-JOURNAL_LIMITS.MAX_LOG_ENTRIES);
}

function sanitizeEventMap(rawEvents) {
  const out = {};
  const validStatuses = new Set(['offered', 'accepted', 'deferred', 'declined', 'settled']);
  const list = Array.isArray(rawEvents)
    ? rawEvents
    : isPlainObj(rawEvents)
      ? Object.entries(rawEvents).map(([k, v]) => (isPlainObj(v) ? { eventId: v.eventId || k, ...v } : null))
      : [];

  for (const item of list) {
    if (!isPlainObj(item)) continue;
    const eventId = nonEmptyStrOrNull(item.eventId);
    if (!eventId) continue;
    const status = validStatuses.has(item.status) ? item.status : 'offered';
    // If duplicate event appears in an array, prefer settled > accepted > deferred > declined > offered
    const rank = { offered: 0, declined: 1, deferred: 2, accepted: 3, settled: 4 };
    const existing = out[eventId];
    if (existing && rank[existing.status] >= rank[status]) continue;
    out[eventId] = {
      eventId,
      npcId: nonEmptyStrOrNull(item.npcId),
      category: nonEmptyStrOrNull(item.category),
      status,
      choiceId: nonEmptyStrOrNull(item.choiceId),
      acceptedDay: Number.isInteger(item.acceptedDay) && item.acceptedDay >= 1 ? item.acceptedDay : null,
      deferredDay: Number.isInteger(item.deferredDay) && item.deferredDay >= 1 ? item.deferredDay : null,
      settledDay: Number.isInteger(item.settledDay) && item.settledDay >= 1 ? item.settledDay : null,
      declinedDay: Number.isInteger(item.declinedDay) && item.declinedDay >= 1 ? item.declinedDay : null,
      settlementKey: nonEmptyStrOrNull(item.settlementKey),
      revisitCount: Number.isInteger(item.revisitCount) && item.revisitCount >= 0 ? item.revisitCount : 0,
      metadata: isPlainObj(item.metadata) ? deepClone(item.metadata) : {},
    };
  }
  return out;
}

function sanitizeCustodyMap(rawCustody) {
  const out = {};
  if (!isPlainObj(rawCustody)) return out;
  for (const [k, rec] of Object.entries(rawCustody)) {
    if (!isPlainObj(rec)) continue;
    const objectId = nonEmptyStrOrNull(rec.objectId) || nonEmptyStrOrNull(k);
    if (!objectId) continue;
    out[objectId] = {
      objectId,
      objectName: nonEmptyStrOrNull(rec.objectName) || objectId,
      ownerNpcId: nonEmptyStrOrNull(rec.ownerNpcId) || 'unknown',
      eventId: nonEmptyStrOrNull(rec.eventId),
      receivedDay: Number.isInteger(rec.receivedDay) && rec.receivedDay >= 1 ? rec.receivedDay : 1,
      returnedDay: Number.isInteger(rec.returnedDay) && rec.returnedDay >= 1 ? rec.returnedDay : null,
      intact: rec.intact !== false,
      active: Boolean(rec.active && !rec.returnedDay),
    };
  }
  return out;
}

function sanitizeLoansMap(rawLoans) {
  const out = {};
  if (!isPlainObj(rawLoans)) return out;
  for (const [k, rec] of Object.entries(rawLoans)) {
    if (!isPlainObj(rec)) continue;
    const objectId = nonEmptyStrOrNull(rec.objectId) || nonEmptyStrOrNull(k);
    if (!objectId) continue;
    out[objectId] = {
      objectId,
      objectName: nonEmptyStrOrNull(rec.objectName) || objectId,
      borrowerNpcId: nonEmptyStrOrNull(rec.borrowerNpcId) || 'unknown',
      eventId: nonEmptyStrOrNull(rec.eventId),
      loanedDay: Number.isInteger(rec.loanedDay) && rec.loanedDay >= 1 ? rec.loanedDay : 1,
      returnedDay: Number.isInteger(rec.returnedDay) && rec.returnedDay >= 1 ? rec.returnedDay : null,
      active: Boolean(rec.active && !rec.returnedDay),
    };
  }
  return out;
}

function sanitizeSettlementsMap(rawSettlements) {
  const out = {};
  const list = Array.isArray(rawSettlements)
    ? rawSettlements
    : isPlainObj(rawSettlements)
      ? Object.entries(rawSettlements).map(([k, v]) => (isPlainObj(v) ? { settlementKey: v.settlementKey || k, ...v } : null))
      : [];

  for (const s of list) {
    if (!isPlainObj(s)) continue;
    const key = nonEmptyStrOrNull(s.settlementKey) || (s.eventId ? `${s.eventId}:once` : null);
    if (!key || out[key]) continue; // strictly keep unique settlement
    out[key] = {
      settlementKey: key,
      eventId: nonEmptyStrOrNull(s.eventId),
      npcId: nonEmptyStrOrNull(s.npcId),
      category: nonEmptyStrOrNull(s.category),
      choiceId: nonEmptyStrOrNull(s.choiceId),
      acceptedDay: Number.isInteger(s.acceptedDay) && s.acceptedDay >= 1 ? s.acceptedDay : 1,
      settledDay: Number.isInteger(s.settledDay) && s.settledDay >= 1 ? s.settledDay : 1,
      crossedDays: Boolean(s.crossedDays),
      narrativeOnly: Boolean(s.narrativeOnly),
      directGoldMutation: 0,
      directItemMutation: false,
    };
  }
  return out;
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
        ? [...new Set(out.dailyOffers.eventIds.filter((s) => typeof s === 'string' && s.length > 0))]
        : [],
    }
    : base.dailyOffers;
  out.events = sanitizeEventMap(out.events);
  out.custody = sanitizeCustodyMap(out.custody);
  out.loans = sanitizeLoansMap(out.loans);
  out.carryOverSnapshots = Array.isArray(out.carryOverSnapshots)
    ? out.carryOverSnapshots.filter(isPlainObj).slice(-JOURNAL_LIMITS.MAX_DAY_SUMMARIES)
    : [];
  out.notes = deduplicateNotes(out.notes);
  out.seenReactions = Array.isArray(out.seenReactions)
    ? [...new Set(out.seenReactions.filter((x) => nonEmptyStrOrNull(x)))].slice(-JOURNAL_LIMITS.MAX_SEEN_REACTIONS)
    : [];
  out.committedOps = Array.isArray(out.committedOps)
    ? [...new Set(out.committedOps.filter((x) => nonEmptyStrOrNull(x)))].slice(-JOURNAL_LIMITS.MAX_COMMITTED_OPS)
    : [];
  out.settlements = sanitizeSettlementsMap(out.settlements);
  out.log = deduplicateLog(out.log);
  out.daySummaries = Array.isArray(out.daySummaries)
    ? out.daySummaries.filter(isPlainObj).slice(-JOURNAL_LIMITS.MAX_DAY_SUMMARIES)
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

  // Keep actionSeq >= max log seq
  const maxLogSeq = out.log.reduce((m, e) => (Number.isInteger(e.seq) && e.seq > m ? e.seq : m), 0);
  if (out.actionSeq < maxLogSeq) out.actionSeq = maxLogSeq;
  return out;
}

/**
 * Pure reconciliation of journal depositMirror against upstream world deposit state.
 * Handles deposit refund cleanly so stale 'held' mirrors NEVER misreport an active or settled deposit!
 */
export function reconcileJournalWithWorld(world, journal) {
  const j = ensureJournalStructure(journal);
  if (!isPlainObj(world)) return j;

  const sg = isPlainObj(world.social?.smallGuild) ? world.social.smallGuild : {};
  const ledger = Array.isArray(world.ledger) ? world.ledger : [];
  const receipts = Array.isArray(world.receipts) ? world.receipts : [];
  const dep = isPlainObj(sg.depositActive) ? sg.depositActive : null;

  const depDelivered = receipts.some((r) => isPlainObj(r) && r.orderId === 'order-small-guild-deposit-01');
  const takeEntry = dep?.ledgerId
    ? ledger.find((e) => isPlainObj(e) && e.id === dep.ledgerId && e.kind === 'small_guild_deposit')
    : null;
  const refundEntry = dep?.refundLedgerId
    ? ledger.find((e) => isPlainObj(e) && e.id === dep.refundLedgerId && e.kind === 'small_guild_deposit_refund')
    : null;

  let nextStatus = 'none';
  if (depDelivered) nextStatus = 'settled';
  else if (dep?.status === 'held' && takeEntry) nextStatus = 'held';
  else if (dep?.status === 'refunded' && refundEntry) nextStatus = 'refunded';

  const prevStatus = j.depositMirror.status;
  j.depositMirror = {
    status: nextStatus,
    ledgerId: takeEntry ? takeEntry.id : null,
    refundLedgerId: refundEntry ? refundEntry.id : null,
    amount: nextStatus === 'held' ? (Number(dep?.amount) || 35) : 0,
    lastSeenDay: j.dayNumber,
  };

  if (prevStatus !== nextStatus && nextStatus === 'refunded') {
    pushJournalLog(j, {
      action: 'reconcile_deposit_refund',
      refundLedgerId: refundEntry.id,
    });
  }
  return j;
}

/**
 * Task 9: Versioned Journal Parser & Migrator.
 * - Handles null/fresh, legacy v0 (unversioned), legacy v1 (`schemaVersion: 1`), v2 current,
 *   corrupted JSON/empty strings/bad roots (`ephemeral_fallback`, `preserveRaw: true`),
 *   and future/foreign versions (`readonly_temp`, `preserveRaw: true`, `canPersist: false`).
 * - Deduplicates repeated events/settlements/notes/logs and reconciles deposit refund if `world` is provided.
 */
export function parseAndMigrateJournal(rawInput, world = null) {
  if (rawInput === null || rawInput === undefined) {
    const fresh = reconcileJournalWithWorld(world, createShopJournal());
    return {
      ok: true,
      mode: 'fresh',
      migratedFrom: null,
      preserveRaw: false,
      canPersist: true,
      reason: 'missing_start_fresh',
      migrationSteps: [],
      warnings: [],
      journal: fresh,
    };
  }

  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    if (rawInput.trim().length === 0) {
      return {
        ok: false,
        mode: 'ephemeral_fallback',
        migratedFrom: null,
        preserveRaw: true,
        canPersist: false,
        reason: 'empty_string',
        migrationSteps: [],
        warnings: ['检测到空字符串存档，已切入临时只读回退且保留原始键值不覆盖。'],
        journal: createShopJournal(),
      };
    }
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        mode: 'ephemeral_fallback',
        migratedFrom: null,
        preserveRaw: true,
        canPersist: false,
        reason: 'corrupted_json',
        migrationSteps: [],
        warnings: ['独立手记 JSON 损坏，已切入临时模式并保留原始数据以防覆盖。'],
        journal: createShopJournal(),
      };
    }
  }

  if (!isPlainObj(parsed)) {
    return {
      ok: false,
      mode: 'ephemeral_fallback',
      migratedFrom: null,
      preserveRaw: true,
      canPersist: false,
      reason: 'invalid_root_type',
      migrationSteps: [],
      warnings: ['手记根节点不是对象，已切入临时回退模式。'],
      journal: createShopJournal(),
    };
  }

  // Foreign journal identifier guard (e.g., accidentally handed a formal world save instead of a journal!)
  if (parsed.journalId && parsed.journalId !== SHOP_JOURNAL_ID) {
    return {
      ok: false,
      mode: 'readonly_temp',
      migratedFrom: null,
      preserveRaw: true,
      canPersist: false,
      reason: 'foreign_journal_id',
      migrationSteps: [],
      warnings: [`识别到非七号铺独立手记标识 (${parsed.journalId})，拒绝覆盖并切入只读临时模式。`],
      journal: createShopJournal(),
    };
  }
  if (parsed.smith && parsed.ledger && parsed.warehouseMaterials && !parsed.journalId) {
    return {
      ok: false,
      mode: 'readonly_temp',
      migratedFrom: null,
      preserveRaw: true,
      canPersist: false,
      reason: 'wrong_payload_world_save',
      migrationSteps: [],
      warnings: ['传入对象是主世界存档而非 P01 独立手记，拒绝覆盖。'],
      journal: createShopJournal(),
    };
  }

  const rawVer = parsed.schemaVersion ?? parsed.version;
  // Detect future / invalid versions strictly BEFORE attempting migration!
  if (rawVer !== undefined) {
    if (typeof rawVer !== 'number' || !Number.isInteger(rawVer) || rawVer < 0) {
      return {
        ok: false,
        mode: 'ephemeral_fallback',
        migratedFrom: null,
        preserveRaw: true,
        canPersist: false,
        reason: 'invalid_schema_version',
        migrationSteps: [],
        warnings: [`无效的版本号 (${String(rawVer)})，切入临时回退并保留原始数据。`],
        journal: createShopJournal(),
      };
    }
    if (rawVer > SHOP_JOURNAL_SCHEMA_VERSION) {
      return {
        ok: false,
        mode: 'readonly_temp',
        migratedFrom: null,
        foundVersion: rawVer,
        supportedVersion: SHOP_JOURNAL_SCHEMA_VERSION,
        preserveRaw: true,
        canPersist: false,
        reason: 'future_schema_version',
        migrationSteps: [],
        warnings: [`检测到更高版本手记 v${rawVer}（当前支持 v${SHOP_JOURNAL_SCHEMA_VERSION}），已切入只读临时模式，绝不降级覆盖。`],
        journal: createShopJournal(),
      };
    }
  }

  const migrationSteps = [];
  const warnings = [];
  let working = deepClone(parsed);
  let migratedFrom = null;

  // Legacy v0 (unversioned draft shape: `{ day, isOpen, jobs, notes }`) -> v1 shape
  if (rawVer === undefined || rawVer === 0) {
    migratedFrom = 0;
    migrationSteps.push('v0_to_v1: mapped day/isOpen/jobs/history into v1 schema');
    const day = Number.isInteger(working.dayNumber) ? working.dayNumber : (Number.isInteger(working.day) && working.day >= 1 ? working.day : 1);
    const phase = working.phase || (working.isOpen === true ? 'open' : working.isOpen === false ? 'closed' : 'opening');
    working = {
      journalId: SHOP_JOURNAL_ID,
      schemaVersion: 1,
      seed: working.seed || 202601,
      dayNumber: day,
      phase,
      events: working.events || working.jobs || {},
      notes: Array.isArray(working.notes)
        ? working.notes.map((n, idx) => (typeof n === 'string' ? { id: `v0-note-${idx}`, day, text: n } : n))
        : [],
      seenReactions: working.seenReactions || [],
      committedOps: working.committedOps || [],
      settlements: working.settlements || {},
      log: working.log || working.history || [],
      daySummaries: working.daySummaries || [],
      depositMirror: working.depositMirror || (working.heldDeposit ? {
        status: 'held',
        amount: Number(working.heldDeposit.amount) || 35,
        ledgerId: working.heldDeposit.ledgerId || null,
        refundLedgerId: null,
        lastSeenDay: day,
      } : undefined),
    };
  }

  // Legacy v1 -> v2 migration
  if ((migratedFrom !== null) || rawVer === 1) {
    if (migratedFrom === null) migratedFrom = 1;
    migrationSteps.push('v1_to_v2: initialized custody/loans/carryOverSnapshots/visitedNpcs/dailyOffers and deduplicated records');
    if (typeof working.open === 'boolean' && !working.phase) {
      working.phase = working.open ? 'open' : 'closed';
    }
    if (Array.isArray(working.events)) {
      warnings.push('已将 v1 数组事件表去重归并为 v2 对象索引。');
    }
    working.schemaVersion = SHOP_JOURNAL_SCHEMA_VERSION;
  }

  // Check for unrecoverable field corruption (e.g. non-number dayNumber like NaN/string)
  if (parsed.dayNumber !== undefined && (!Number.isInteger(parsed.dayNumber) || parsed.dayNumber < 1)) {
    warnings.push('dayNumber 字段异常，已安全重置为 1。');
  }

  let normalized = ensureJournalStructure(working);

  // Deduplicate active custody/loans if legacy data left settled events with lingering active flags
  for (const rec of Object.values(normalized.custody)) {
    const ev = rec.eventId ? normalized.events[rec.eventId] : null;
    if (ev && (ev.status === 'settled' || ev.status === 'declined') && rec.active) {
      rec.active = false;
      rec.returnedDay = ev.settledDay || ev.declinedDay || normalized.dayNumber;
      warnings.push(`已清理已结事件 ${rec.eventId} 残留的暂存占用 ${rec.objectId}。`);
    }
  }
  for (const rec of Object.values(normalized.loans)) {
    const ev = rec.eventId ? normalized.events[rec.eventId] : null;
    if (ev && (ev.status === 'settled' || ev.status === 'declined') && rec.active) {
      rec.active = false;
      rec.returnedDay = ev.settledDay || ev.declinedDay || normalized.dayNumber;
      warnings.push(`已清理已结事件 ${rec.eventId} 残留的借物占用 ${rec.objectId}。`);
    }
  }

  if (world) {
    normalized = reconcileJournalWithWorld(world, normalized);
  }

  return {
    ok: true,
    mode: migratedFrom !== null ? 'migrated' : 'loaded',
    migratedFrom,
    preserveRaw: false,
    canPersist: true,
    reason: migratedFrom !== null ? `migrated_from_v${migratedFrom}` : 'ok',
    migrationSteps,
    warnings,
    journal: normalized,
  };
}

export function serializeJournal(journal) {
  const clean = ensureJournalStructure(journal);
  const json = JSON.stringify(clean);
  const bytes = utf8ByteLength(json);
  return {
    ok: bytes <= JOURNAL_LIMITS.MAX_SERIALIZED_BYTES,
    bytes,
    maxBytes: JOURNAL_LIMITS.MAX_SERIALIZED_BYTES,
    json,
  };
}

/**
 * Verifies all structural & boundedness invariants on a journal (used by tests & 1,000-seed property suite).
 */
export function validateJournalIntegrity(journal) {
  const issues = [];
  if (!isPlainObj(journal)) return deepFreeze({ ok: false, issues: ['journal_not_object'] });
  if (journal.journalId !== SHOP_JOURNAL_ID) issues.push('invalid_journal_id');
  if (journal.schemaVersion !== SHOP_JOURNAL_SCHEMA_VERSION) issues.push('invalid_schema_version');
  if (!Number.isInteger(journal.dayNumber) || journal.dayNumber < 1) issues.push('invalid_day_number');
  if (!['opening', 'open', 'closed'].includes(journal.phase)) issues.push('invalid_phase');
  if (Array.isArray(journal.log) && journal.log.length > JOURNAL_LIMITS.MAX_LOG_ENTRIES) issues.push('log_exceeds_limit');
  if (Array.isArray(journal.committedOps) && journal.committedOps.length > JOURNAL_LIMITS.MAX_COMMITTED_OPS) issues.push('committedOps_exceeds_limit');
  if (Array.isArray(journal.seenReactions) && journal.seenReactions.length > JOURNAL_LIMITS.MAX_SEEN_REACTIONS) issues.push('seenReactions_exceeds_limit');
  if (Array.isArray(journal.notes) && journal.notes.length > JOURNAL_LIMITS.MAX_NOTES) issues.push('notes_exceeds_limit');

  // Verify unique active custody & loan owners per objectId
  const activeCustodyIds = new Set();
  for (const [k, rec] of Object.entries(journal.custody || {})) {
    if (rec?.active) {
      if (activeCustodyIds.has(rec.objectId || k)) issues.push(`duplicate_active_custody:${k}`);
      activeCustodyIds.add(rec.objectId || k);
    }
  }
  const activeLoanIds = new Set();
  for (const [k, rec] of Object.entries(journal.loans || {})) {
    if (rec?.active) {
      if (activeLoanIds.has(rec.objectId || k)) issues.push(`duplicate_active_loan:${k}`);
      activeLoanIds.add(rec.objectId || k);
    }
  }

  // Verify zero direct gold/item mutation recorded on settlements
  for (const [key, s] of Object.entries(journal.settlements || {})) {
    if (s.directGoldMutation !== 0 || s.directItemMutation !== false) {
      issues.push(`illegal_direct_mutation_in_settlement:${key}`);
    }
  }

  const ser = serializeJournal(journal);
  if (!ser.ok) issues.push(`serialized_bytes_exceeded:${ser.bytes}`);

  return deepFreeze({
    ok: issues.length === 0,
    bytes: ser.bytes,
    logLength: Array.isArray(journal.log) ? journal.log.length : 0,
    issues,
  });
}
