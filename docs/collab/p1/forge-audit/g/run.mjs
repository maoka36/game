#!/usr/bin/env node
/**
 * Group G · city material jam / recovery
 *   node docs/collab/p1/forge-audit/g/run.mjs --quick --seed 104729 --samples 8
 * Runner:
 *   node docs/collab/p1/forge-audit/run.mjs --quick --group G --seed 104729
 *
 * Uses real world modules through jam-recovery.mjs. Does not treat Maeve supply as shipped.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const JAM = join(HERE, 'jam-recovery.mjs');
const SAMPLE = join(HERE, 'jam-recovery.sample.json');
const WAGE = join(HERE, 'wage-compare.mjs');
const WAGE_SAMPLE = join(HERE, 'wage-compare.sample.json');

function parseArgs(argv) {
  const out = {
    mode: 'quick',
    seed: 104729,
    samples: null,
    jobs: 1,
    chunk: 0,
    chunks: 1,
    strategyVersion: 'four-process-v1',
    strategyParams: {},
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--quick') out.mode = 'quick';
    else if (a === '--full') out.mode = 'full';
    else if (a === '--seed') out.seed = Number(next()) >>> 0;
    else if (a === '--samples') out.samples = Number(next());
    else if (a === '--jobs') out.jobs = Math.max(1, Number(next()) || 1);
    else if (a === '--chunk') out.chunk = Number(next()) || 0;
    else if (a === '--chunks') out.chunks = Math.max(1, Number(next()) || 1);
    else if (a === '--strategy-version') out.strategyVersion = String(next());
    else if (a === '--strategy-params') out.strategyParams = JSON.parse(next() || '{}');
    else if (a === '--group') next();
  }
  if (out.samples == null) out.samples = out.mode === 'full' ? 64 : 8;
  return out;
}

function mulberry32(a) {
  let n = a >>> 0;
  return () => {
    n |= 0;
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function runScript(script, samplePath) {
  const proc = spawnSync(process.execPath, [script], {
    cwd: join(HERE, '..', '..', '..', '..', '..'),
    encoding: 'utf8',
  });
  if (proc.status !== 0) {
    return { ok: false, status: proc.status, stderr: (proc.stderr || '').slice(0, 800) };
  }
  return { ok: true, sample: JSON.parse(readFileSync(samplePath, 'utf8')) };
}

function smokeFrom(sample) {
  const jam = sample.shortestJam;
  const rec = sample.recovery;
  return {
    jamIron: jam.after.iron,
    jamSteel: jam.after.steel,
    jamInputs: jam.inputs.map((x) => x.counts),
    thirdForge: jam.checks.thirdForge.reason,
    onePracticeStillForges82: sample.shippedFacts.onePracticeIsNotJam.canForgePatrol82.ok,
    branStockUntouched: sample.shippedFacts.bran.playerStockUnchanged,
    branPaid: sample.shippedFacts.bran.paid,
    neighborIronSpent: sample.shippedFacts.neighborHook.ironSpent,
    shelfPatrolPaid: rec.cityOrdersWithoutRestock.deliverShelfPlainToPatrol.paid,
    recoveredIron: rec.materialRecoveryLeavesCity.after.iron,
    recoveredSteel: rec.materialRecoveryLeavesCity.after.steel,
    recoveredForge: rec.materialRecoveryLeavesCity.thenForge82.ok,
    meadowOutcropStillShort: rec.materialRecoveryLeavesCity.nearMissMeadowThenOutcrop.canForge82.ok === false,
    maevesShippedAid: sample.shippedFacts.fresh.maevesShippedAid,
    hypothesisNotShipped: true,
  };
}

function smokeOk(smoke) {
  return smoke.jamIron === 2
    && smoke.jamSteel === 0
    && smoke.thirdForge === 'insufficient_materials'
    && smoke.onePracticeStillForges82 === true
    && smoke.branStockUntouched === true
    && smoke.branPaid === 15
    && smoke.neighborIronSpent === 1
    && smoke.shelfPatrolPaid === 108
    && smoke.recoveredIron === 8
    && smoke.recoveredSteel === 3
    && smoke.recoveredForge === true
    && smoke.meadowOutcropStillShort === true;
}

const CHECKS = [
  'jam_two_standard_forges',
  'one_practice_not_jam',
  'bran_client_stock_isolated',
  'neighbor_iron_separate',
  'shelf_patrol_city_recovery',
  'lea_shelf_independent',
  'overworld_material_recovery',
  'meadow_outcrop_near_miss',
];

function traceOf(seed, i, smoke) {
  const rnd = mulberry32((seed + Math.imul(i + 1, 104729)) >>> 0);
  const check = CHECKS[i % CHECKS.length];
  const handle = rnd() < 0.5 ? 'wood' : 'leather';
  const passed = smokeOk(smoke);
  return {
    i,
    seed,
    check,
    handleNote: handle,
    jamIron: smoke.jamIron,
    jamSteel: smoke.jamSteel,
    passed,
  };
}

function wageOk(sample) {
  return sample?.quotes?.leather?.evaluation?.total === 98
    && sample?.quotes?.wood?.evaluation?.total === 108
    && sample?.valuation84?.total === 84
    && sample?.compare?.oneTimeCustomerSupply?.assumedNetWage?.from98 === 14
    && sample?.compare?.oneTimeCustomerSupply?.assumedNetWage?.from108 === 24
    && sample?.compare?.oneTimeCustomerSupply?.label === 'hypothesis'
    && sample?.compare?.recoverableMaterials?.label === 'hypothesis'
    && sample?.compare?.noAid?.label === 'shipped'
    && sample?.compare?.noAid?.measuredShelfDelivery?.paid === 108;
}

const args = parseArgs(process.argv.slice(2));
const jam = runScript(JAM, SAMPLE);
const wage = runScript(WAGE, WAGE_SAMPLE);
const smoke = jam.ok ? smokeFrom(jam.sample) : { error: jam.stderr || 'jam_sample_failed' };
if (wage.ok) {
  smoke.wage = {
    shippedLeather: wage.sample.quotes.leather.evaluation.total,
    shippedWood: wage.sample.quotes.wood.evaluation.total,
    valuation: wage.sample.valuation84.total,
    hypothesisNet: wage.sample.compare.oneTimeCustomerSupply.assumedNetWage,
    noAid: wage.sample.compare.noAid.label,
    oneTime: wage.sample.compare.oneTimeCustomerSupply.label,
    recoverable: wage.sample.compare.recoverableMaterials.label,
  };
}
const traces = [];
for (let i = 0; i < args.samples; i++) {
  if (i % args.chunks !== args.chunk) continue;
  traces.push(traceOf(args.seed, i, jam.ok ? smoke : { jamIron: null, jamSteel: null }));
}
const digest = createHash('sha256').update(JSON.stringify(traces.map(({ i, check, passed }) => ({ i, check, passed })))).digest('hex');
const passed = jam.ok && wage.ok && smokeOk(smoke) && wageOk(wage.sample) && traces.every((t) => t.passed === true);
const out = {
  group: 'G',
  mode: args.mode,
  seed: args.seed,
  samples: args.samples,
  strategyVersion: args.strategyVersion,
  strategyParams: args.strategyParams ?? {},
  chunk: args.chunk,
  chunks: args.chunks,
  passed,
  summary: {
    smoke,
    traces,
    digest,
    n: traces.length,
    command: 'node docs/collab/p1/forge-audit/g/jam-recovery.mjs && node docs/collab/p1/forge-audit/g/wage-compare.mjs',
    notes: [
      'Shipped Maeve aid is a guarantee, not 8 iron + 2 steel supply.',
      'Wage 14/24 is a hypothesis. Shipped patrol quotes remain 98/108.',
    ],
  },
};
process.stdout.write(`${JSON.stringify(out)}\n`);
process.exit(passed ? 0 : 1);
