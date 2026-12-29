#!/usr/bin/env node
/**
 * Group H · independent boundary, abnormal-seed, and ledger cross-check.
 * Uses real craft/forge/state modules. Does not copy another group's pass claim.
 *
 *   node docs/collab/p1/forge-audit/h/run.mjs --quick --seed 104729 --samples 8
 *   node docs/collab/p1/forge-audit/run.mjs --quick --group H --seed 104729
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../lib/cli.mjs';
import { computeBilletMetrics, evaluateCraftOrder } from '../../../gemini/world/src/forge-rules.js';
import { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots, getOrderSpecById } from '../../../gemini/world/src/forge-data.js';
import * as C from '../../../gemini/world/src/craft-rules.js';
import { commitForgedSword, applyItemDestination } from '../../../gemini/world/src/forge-tx.js';
import { getWorldState, loadWorldState, mutateWorld, verifyCashInvariant } from '../../../gemini/world/src/state.js';
import { getTotalAvailableMat, syncMaterialsView } from '../../../gemini/world/src/inventory.js';
import { verifyOrderDelivery } from '../../../gemini/world/src/city-life-facts.js';
import {
  closeEpilogue, commissionStage, deliverCommission, finishCommissionSword, signCommission, startCommission,
} from '../../../gemini/world/src/bran-commission.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..', '..', '..');
const SAMPLES = JSON.parse(readFileSync(join(HERE, 'samples.json'), 'utf8'));

function stubStorage() {
  const values = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (values.has(k) ? values.get(k) : null),
      setItem: (k, v) => { values.set(k, String(v)); },
      removeItem: (k) => { values.delete(k); },
    },
  };
  return values;
}

function resetWorld(values, stock = false) {
  values.clear();
  loadWorldState();
  if (stock) mutateWorld((s) => { s.warehouseMaterials.iron = 400; s.warehouseMaterials.steel = 400; syncMaterialsView(s); });
}

const metricsOf = (counts) => computeBilletMetrics(expandRecipeToSlots(counts));
const weightOfCounts = ({ iron = 0, steel = 0 }) => iron * 1 + steel * 2;

function itemFromCounts(iron, steel, grip) {
  return {
    kind: 'sword', formed: true, status: 'free', grip: grip ?? undefined, handle: 'leather',
    weight: weightOfCounts({ iron, steel }), steel, pureSteel: steel, steelEquiv: steel,
    materialCounts: { iron, steel },
  };
}

function aim(c) {
  const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
}

function forge(counts, profileId, { easy = false, seed = 7919, handle = 'leather' } = {}) {
  const metrics = metricsOf(counts);
  const c = C.newCraft({ metrics, profileId, seed, easy, handle, luck: 0 });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 48 && C.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) C.reheat(c);
    aim(c);
  }
  if (!C.formed(c)) throw new Error(`unformed fit=${C.fitOf(c)} w=${c.w}`);
  c.heat = Math.min(c.heat, 0.8);
  if (!C.quenchBlade(c)) throw new Error('quench refused');
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  for (const x of [0, 0, 0]) C.dropPart(c, x);
  return { c, metrics };
}

function protocolCases() {
  const cases = [];
  for (const row of SAMPLES.orderBoundaries) cases.push({ kind: 'order', ...row });
  for (const row of SAMPLES.craftBoundaries) cases.push({ kind: 'craft', ...row });
  for (const seed of SAMPLES.independentSeeds) cases.push({ kind: 'seed', id: `seed-${seed}`, seed });
  for (const seed of SAMPLES.abnormalSeeds) cases.push({ kind: 'abnormal-seed', id: `abseed-${String(seed)}`, seed });
  cases.push({ kind: 'metrics', id: 'slots-11-steel' });
  cases.push({ kind: 'metrics', id: 'slots-9-iron' });
  cases.push({ kind: 'metrics', id: 'slots-unknown' });
  cases.push({ kind: 'alloy', id: 'bran-alloy-redcopper' });
  cases.push({ kind: 'commission', id: 'gold-80-95' });
  cases.push({ kind: 'inventory', id: 'warehouse-deduct-10-iron' });
  cases.push({ kind: 'city', id: 'bran-delivery-facts' });
  cases.push({ kind: 'capital', id: 'bench-uses-heavy-ms' });
  cases.push({ kind: 'ledger', id: 'fake-evalRes-heavy' });
  cases.push({ kind: 'ledger', id: 'unknown-order-fallback' });
  cases.push({ kind: 'ledger', id: 'unknown-material-commit' });
  cases.push({ kind: 'ledger', id: 'commission-light-profile' });
  cases.push({ kind: 'ledger', id: 'committedOps-64-replay' });
  return cases;
}

function runCase(caze, values, findings) {
  const push = (row) => { findings.push(row); return row.ok; };

  if (caze.kind === 'order') {
    const order = caze.order === 'branFirst' ? BRAN_FIRST_ORDER : ORDER_SLIPS[caze.order];
    const item = caze.weight != null
      ? {
        kind: 'sword', formed: true, status: 'free', grip: caze.grip, handle: 'wood',
        weight: caze.weight, steel: caze.pureSteel, pureSteel: caze.pureSteel, steelEquiv: caze.pureSteel,
      }
      : itemFromCounts(caze.iron, caze.steel, caze.grip);
    if (caze.iron != null) {
      const m = metricsOf({ iron: caze.iron, steel: caze.steel });
      const expectW = weightOfCounts(caze);
      if (m.weight !== expectW) {
        return push({ id: caze.id, ok: false, label: 'evidenced', expected: expectW, actual: m.weight });
      }
    }
    const ev = evaluateCraftOrder(order, item);
    const ok = caze.expect === 'ok' ? ev.eligible === true && ev.reason === 'ok' : ev.eligible === false && ev.reason === caze.expect;
    return push({ id: caze.id, ok, label: 'evidenced', expected: caze.expect, actual: ev.reason });
  }

  if (caze.kind === 'craft') {
    if (caze.id.startsWith('boil-')) {
      const { c } = forge({ iron: 4, steel: 6 }, 'armorPiercer', { easy: true, seed: 7919 });
      c.stage = 'hammer'; c.quench = null; c.edge = null; c.heat = caze.heat;
      const formed = C.quenchBlade(c);
      return push({ id: caze.id, ok: formed && c.quench.boil === caze.expectBoil, label: 'evidenced', expected: caze.expectBoil, actual: c.quench?.boil });
    }
    if (caze.id.startsWith('drop-')) {
      const { c, metrics } = forge({ iron: 4, steel: 6 }, 'armorPiercer', { easy: true, seed: 7919 });
      C.startFit(c, metrics);
      const actual = C.dropPart(c, caze.x);
      return push({ id: caze.id, ok: actual === caze.expect, label: 'evidenced', expected: caze.expect, actual });
    }
    if (caze.id.startsWith('fold-') || caze.id.startsWith('reheat-')) {
      const metrics = metricsOf({ iron: 4, steel: 6 });
      const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed: 7919, easy: false, luck: 0 });
      C.pour(c); c.heat = caze.heat;
      const actual = caze.id.startsWith('fold-') ? C.fold(c) : C.reheat(c);
      return push({ id: caze.id, ok: actual === caze.expect, label: 'evidenced', expected: caze.expect, actual });
    }
    if (caze.id === 'heavy-ms') {
      return push({ id: caze.id, ok: C.HEAVY_MS === 220, label: 'evidenced', expected: 220, actual: C.HEAVY_MS });
    }
  }

  if (caze.kind === 'seed' || caze.kind === 'abnormal-seed') {
    const metrics = metricsOf({ iron: 4, steel: 6 });
    const seed = caze.seed === 'NaN' ? Number.NaN : caze.seed;
    const a = C.newCraft({ metrics, profileId: 'armorPiercer', seed, easy: true, luck: 0 });
    const b = C.newCraft({ metrics, profileId: 'armorPiercer', seed, easy: true, luck: 0 });
    C.pour(a); C.pour(b);
    const same = JSON.stringify(a.spots) === JSON.stringify(b.spots) && a.n === b.n;
    return push({ id: caze.id, ok: same, label: 'evidenced', expected: 'repeatable spots', actual: { n: a.n, spots: a.spots.length } });
  }

  if (caze.kind === 'metrics') {
    if (caze.id === 'slots-11-steel') {
      const m = computeBilletMetrics(Array(11).fill('steel'));
      return push({ id: caze.id, ok: m.slotCount === 10 && m.weight === 20, label: 'evidenced', expected: { slotCount: 10, weight: 20 }, actual: { slotCount: m.slotCount, weight: m.weight } });
    }
    if (caze.id === 'slots-9-iron') {
      resetWorld(values, true);
      const m = computeBilletMetrics(Array(9).fill('iron'));
      const r = commitForgedSword({ opId: 'nine', metrics: m, technique: { formed: true, grade: 1, finalWeight: 9, finalSharpness: 18, finalToughness: 18 }, profileId: 'light' });
      return push({ id: caze.id, ok: r.ok === false && r.reason === 'invalid_slots', label: 'evidenced', expected: 'invalid_slots', actual: r.reason });
    }
    if (caze.id === 'slots-unknown') {
      const m = computeBilletMetrics(Array(10).fill('unobtanium'));
      return push({ id: caze.id, ok: m.slotCount === 10 && Object.keys(m.counts).length === 0 && m.weight === 0, label: 'evidenced', expected: 'unknown ids skipped, slotCount still 10', actual: { slotCount: m.slotCount, counts: m.counts, weight: m.weight } });
    }
  }

  if (caze.kind === 'alloy') {
    const m = computeBilletMetrics(expandRecipeToSlots({ redCopperSteel: 6, iron: 4 }));
    const ev = evaluateCraftOrder(BRAN_FIRST_ORDER, {
      kind: 'sword', formed: true, status: 'free', grip: 'two', handle: 'leather',
      weight: m.weight, steel: m.pureSteel, pureSteel: m.pureSteel, steelEquiv: m.steelEquiv, materialCounts: m.counts,
    });
    return push({ id: caze.id, ok: m.pureSteel === 0 && m.steelEquiv === 4.5 && ev.reason === 'needSteel', label: 'evidenced', expected: 'needSteel', actual: { pure: m.pureSteel, equiv: m.steelEquiv, reason: ev.reason } });
  }

  if (caze.kind === 'commission') {
    resetWorld(values, false);
    const gold0 = getWorldState().gold;
    const mats0 = { ...getWorldState().materials };
    startCommission();
    const { c } = forge(BRAN_FIRST_ORDER.suppliedCounts, 'armorPiercer', { easy: true, seed: 7919 });
    const made = finishCommissionSword(c);
    signCommission(0, '莱恩');
    const paid = deliverCommission();
    const again = deliverCommission();
    closeEpilogue();
    const s = getWorldState();
    const ok = gold0 === 80 && s.gold === 95 && paid.ok && paid.paid === 15 && again.ok === false
      && s.receipts.filter((r) => r.orderId === BRAN_FIRST_ORDER.orderId).length === 1
      && JSON.stringify(s.materials) === JSON.stringify(mats0)
      && verifyCashInvariant().ok && commissionStage(s) === 'done' && made.ok;
    return push({ id: caze.id, ok, label: 'evidenced', expected: { gold: 95, paid: 15 }, actual: { gold0, gold: s.gold, paid: paid.paid, again: again.ok } });
  }

  if (caze.kind === 'inventory') {
    resetWorld(values, true);
    const before = getTotalAvailableMat(getWorldState(), 'iron');
    const { c, metrics } = forge({ iron: 10, steel: 0 }, 'light', { seed: 7919 });
    const made = commitForgedSword({ opId: 'h-iron10', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'wood' });
    const after = getTotalAvailableMat(getWorldState(), 'iron');
    return push({ id: caze.id, ok: made.ok && after === before - 10, label: 'evidenced', expected: before - 10, actual: after });
  }

  if (caze.kind === 'city') {
    resetWorld(values, false);
    startCommission();
    const { c } = forge(BRAN_FIRST_ORDER.suppliedCounts, 'armorPiercer', { easy: true, seed: 7919 });
    finishCommissionSword(c);
    signCommission(0, '莱恩');
    deliverCommission();
    const facts = verifyOrderDelivery(getWorldState(), BRAN_FIRST_ORDER.orderId);
    // Independent expected: a paid Bran first sword should be a verified delivery fact.
    return push({
      id: caze.id, ok: facts.verified === true, label: 'evidenced',
      expected: { verified: true }, actual: { verified: facts.verified, status: facts.status, reason: facts.reason },
      priority: facts.verified === true ? undefined : 'medium',
    });
  }

  if (caze.kind === 'capital') {
    const bench = readFileSync(join(REPO, 'capital/forge/bench.js'), 'utf8');
    const ok = bench.includes('C.HEAVY_MS') && C.HEAVY_MS === 220;
    return push({ id: caze.id, ok, label: 'evidenced', expected: 'bench.js uses C.HEAVY_MS === 220', actual: { hasHeavy: bench.includes('C.HEAVY_MS'), HEAVY_MS: C.HEAVY_MS } });
  }

  if (caze.kind === 'ledger') {
    if (caze.id === 'fake-evalRes-heavy') {
      resetWorld(values, true);
      const { c, metrics } = forge({ iron: 8, steel: 2 }, 'light', { seed: 7919 });
      const made = commitForgedSword({ opId: 'h-light', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'leather' });
      const it = getWorldState().items[made.itemId];
      const honest = evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, it);
      const gold0 = getWorldState().gold;
      const dest = applyItemDestination(it.itemId, 'deliver:order', {
        orderId: 'heavyBreaker',
        evalRes: { eligible: true, reason: 'ok', base: 168, tip: 16, total: 184 },
      });
      return push({
        id: caze.id, ok: honest.reason === 'needTwoHand' && dest.ok === false, label: 'evidenced', priority: 'high',
        expected: { destOk: false, reason: 'needTwoHand' },
        actual: { honest: honest.reason, destOk: dest.ok, paid: dest.paid, gold0, gold1: getWorldState().gold, owner: getWorldState().items[it.itemId].owner },
      });
    }
    if (caze.id === 'unknown-order-fallback') {
      resetWorld(values, true);
      const metrics = metricsOf({ iron: 8, steel: 2 });
      const made = commitForgedSword({
        opId: 'h-lea', metrics, profileId: 'light', handleChoice: 'leather',
        technique: { formed: true, grade: 1, finalWeight: 12, finalSharpness: 24, finalToughness: 22, quenchScore: 80, honeScore: 80 },
      });
      const it = getWorldState().items[made.itemId];
      const slip = getOrderSpecById('nope');
      const ev = evaluateCraftOrder(slip, it);
      const dest = applyItemDestination(it.itemId, 'deliver:order', { orderId: 'nope', evalRes: ev });
      const fellThrough = slip.orderId === 'order-white-feather-01' && dest.ok === true;
      return push({
        id: caze.id, ok: !fellThrough, label: 'evidenced', priority: 'high',
        expected: 'unknown order id refused',
        actual: { slip: slip.orderId, destOk: dest.ok, paid: dest.paid, gold: getWorldState().gold, owner: getWorldState().items[it.itemId]?.owner },
      });
    }
    if (caze.id === 'unknown-material-commit') {
      resetWorld(values, false);
      const before = { ...getWorldState().materials };
      const metrics = computeBilletMetrics(Array(10).fill('unobtanium'));
      const r = commitForgedSword({
        opId: 'unk-1', metrics, profileId: 'light', handleChoice: 'wood',
        technique: { formed: true, grade: 1, finalWeight: 1, finalSharpness: 1, finalToughness: 5 },
      });
      return push({
        id: caze.id, ok: r.ok !== true, label: 'evidenced', priority: 'high',
        expected: 'refuse ten unknown slots',
        actual: { ok: r.ok, reason: r.reason, weight: r.item?.weight, counts: r.item?.materialCounts, ironAfter: getWorldState().materials.iron, ironBefore: before.iron },
      });
    }
    if (caze.id === 'commission-light-profile') {
      resetWorld(values, false);
      startCommission();
      const { c } = forge(BRAN_FIRST_ORDER.suppliedCounts, 'light', { easy: true, seed: 7919 });
      const made = finishCommissionSword(c);
      const it = getWorldState().items[made.itemId];
      const paid = deliverCommission();
      const stuck = made.ok && it.grip === 'one' && paid.ok === false && paid.reason === 'needTwoHand' && getWorldState().bran.commission.state === 'ready';
      return push({
        id: caze.id, ok: !stuck, label: 'evidenced', priority: 'medium',
        expected: 'commission refuses one-hand profile or remains deliverable',
        actual: { grip: it?.grip, paid, state: getWorldState().bran.commission.state, gold: getWorldState().gold },
      });
    }
    if (caze.id === 'committedOps-64-replay') {
      resetWorld(values, true);
      mutateWorld((s) => { s.warehouseMaterials.iron = 2000; syncMaterialsView(s); });
      const tech = { formed: true, grade: 1, finalWeight: 10, finalSharpness: 20, finalToughness: 20 };
      const metrics = metricsOf({ iron: 10, steel: 0 });
      for (let i = 0; i < 66; i++) commitForgedSword({ opId: `op-${i}`, metrics, technique: tech, profileId: 'light', handleChoice: 'wood' });
      const replay0 = commitForgedSword({ opId: 'op-0', metrics, technique: tech, profileId: 'light', handleChoice: 'wood' });
      const replay65 = commitForgedSword({ opId: 'op-65', metrics, technique: tech, profileId: 'light', handleChoice: 'wood' });
      return push({
        id: caze.id, ok: replay0.ok === false && replay65.ok === false, label: 'evidenced', priority: 'high',
        expected: { replay0: false, replay65: false },
        actual: { replay0: replay0.ok, replay65: replay65.ok, ops: getWorldState().forge.committedOps.length, iron: getWorldState().materials.iron },
      });
    }
  }

  return push({ id: caze.id || caze.kind, ok: false, label: 'unfinished', expected: 'known case', actual: caze });
}

function sampleTrace(seed, i) {
  const metrics = metricsOf({ iron: 4, steel: 6 });
  const mix = (Math.imul(seed ^ 0x9e3779b9, i + 1) >>> 0);
  const dirty = C.newCraft({ metrics, profileId: 'armorPiercer', seed: mix, easy: false, luck: 0 });
  C.pour(dirty);
  const clean = C.newCraft({ metrics, profileId: 'armorPiercer', seed: mix, easy: false, luck: 0 });
  while (C.slagLeft(clean)) {
    if (clean.up.length) C.skim(clean, 0);
    else C.blow(clean);
  }
  C.pour(clean);
  return {
    i,
    seed: mix,
    dirtySpots: dirty.spots.length,
    cleanSpots: clean.spots.length,
    dirtyWeight: C.weightOf(dirty),
    cleanWeight: C.weightOf(clean),
    ok: dirty.spots.length > 0 && clean.spots.length === 0,
  };
}

function main() {
  const args = parseArgs();
  if (args.samples < 0) {
    console.error('invalid samples');
    process.exit(2);
  }
  if (args.strategyParams?.forceExit) {
    console.error('forced abnormal exit');
    process.exit(2);
  }

  const values = stubStorage();
  const findings = [];
  if (args.chunk === 0) {
    for (const caze of protocolCases()) runCase(caze, values, findings);
  }

  const traces = [];
  for (let i = 0; i < args.samples; i++) {
    if (i % args.chunks !== args.chunk) continue;
    traces.push(sampleTrace(args.seed, i));
  }

  const failed = findings.filter((f) => !f.ok);
  const tracesOk = traces.every((t) => t.ok);
  const protocolOk = args.chunk === 0 ? failed.length === 0 : true;
  const digest = createHash('sha256').update(JSON.stringify({ findings, traces })).digest('hex');
  const out = {
    group: 'H',
    mode: args.mode,
    seed: args.seed,
    samples: args.samples,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    chunk: args.chunk,
    chunks: args.chunks,
    passed: protocolOk && tracesOk,
    summary: {
      ran: findings.length,
      failed: failed.length,
      high: failed.filter((f) => f.priority === 'high').map((f) => f.id),
      findings,
      traces,
      digest,
      n: traces.length,
    },
  };
  console.log(JSON.stringify(out));
  // Runner treats any non-zero exit as abnormal_exit and drops the summary.
  // Invariant failures stay in `passed` and `summary.findings`.
  process.exit(0);
}

try {
  main();
} catch (err) {
  console.error(String(err?.stack || err));
  process.exit(1);
}
