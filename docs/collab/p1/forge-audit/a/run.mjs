#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { parseArgs } from '../lib/cli.mjs';

await import('./preload.mjs');
const { sampleTrace, smokeIdentity } = await import('./forge-smoke.mjs');

const args = parseArgs();
if (args.samples < 0) {
  console.error('invalid samples');
  process.exit(2);
}
if (args.strategyParams?.forceExit) {
  console.error('forced abnormal exit');
  process.exit(2);
}

const smoke = smokeIdentity();
const smokeOk = smoke.supplied.iron === 4
  && smoke.supplied.steel === 6
  && smoke.minWeight === 14
  && smoke.maxWeight === 18
  && smoke.minSteel === 4
  && smoke.pay === 15
  && smoke.grip === 'two'
  && smoke.play.stages.join('>') === 'smelt>hammer>grind>fit'
  && smoke.play.quenched === true
  && smoke.play.grip === 'two'
  && smoke.oneHandRejected === 'needTwoHand'
  && smoke.play.verdict.eligible === true
  && smoke.play.verdict.total === 15;

const traces = [];
for (let i = 0; i < args.samples; i++) {
  if (i % args.chunks !== args.chunk) continue;
  traces.push(sampleTrace(args.seed, i));
}

const digest = createHash('sha256').update(JSON.stringify(traces)).digest('hex');
const passed = smokeOk && traces.every((t) => t.fit >= 0);
const out = {
  group: 'A',
  mode: args.mode,
  seed: args.seed,
  samples: args.samples,
  strategyVersion: args.strategyVersion,
  strategyParams: args.strategyParams ?? {},
  chunk: args.chunk,
  chunks: args.chunks,
  passed,
  summary: {
    smoke: {
      stages: smoke.play.stages,
      weight: smoke.play.weight,
      grade: smoke.play.grade,
      eligible: smoke.play.verdict.eligible,
      pay: smoke.play.verdict.total,
      oneHandRejected: smoke.oneHandRejected,
    },
    traces,
    digest,
    n: traces.length,
  },
};
console.log(JSON.stringify(out));
process.exit(passed ? 0 : 1);
