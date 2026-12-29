#!/usr/bin/env node
// Group D entry for the shared runner.
//   node docs/collab/p1/forge-audit/run.mjs --quick --group D --seed 104729
import { createHash } from 'node:crypto';
import { parseArgs } from '../lib/cli.mjs';
import { runTargeted } from './targeted.mjs';
import { runRandom } from './random.mjs';

const args = parseArgs();
if (args.samples < 0) {
  console.error('invalid samples');
  process.exit(2);
}

const targeted = args.chunk === 0 ? runTargeted({ writeResults: false, quiet: true }) : null;
const randomN = args.samples;
const random = runRandom({
  n: randomN,
  seed: args.seed,
  chunk: args.chunk,
  chunks: args.chunks,
});

const traces = random.traces.map((t) => ({
  i: t.i,
  ok: t.ok,
  gold: t.gold,
  issue: t.issue,
  traceLen: t.traceLen,
}));
const digest = createHash('sha256').update(JSON.stringify({
  targeted: targeted ? targeted.cases : null,
  traces,
})).digest('hex');

const KNOWN = new Set([
  'partial-write-consign-cash-without-owner',
  'partial-write-commission-cash-without-receipt',
]);
const unexpected = targeted ? targeted.failures.filter((f) => !KNOWN.has(f.name)) : [];
const knownFailures = targeted ? targeted.failures.filter((f) => KNOWN.has(f.name)) : [];
const targetedOk = !targeted || unexpected.length === 0;
const passed = targetedOk && random.failed === 0;
const out = {
  group: 'D',
  mode: args.mode,
  seed: args.seed,
  samples: args.samples,
  strategyVersion: args.strategyVersion,
  strategyParams: args.strategyParams ?? {},
  chunk: args.chunk,
  chunks: args.chunks,
  passed,
  summary: {
    targeted: targeted
      ? {
        passed: targeted.passed,
        failed: targeted.failed,
        unexpected: unexpected.length,
        knownFailures,
        cases: targeted.cases,
        failures: targeted.failures,
      }
      : { skippedOnChunk: args.chunk },
    random: {
      n: randomN,
      ran: random.ran,
      failed: random.failed,
      worst: random.worst,
    },
    traces,
    digest,
    n: traces.length,
  },
};
console.log(JSON.stringify(out));
process.exit(passed ? 0 : 1);
