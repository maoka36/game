#!/usr/bin/env node
/**
 * 从仓库根目录：
 *   node docs/collab/grok/round2/run.mjs --quick
 *   node docs/collab/grok/round2/run.mjs --full
 *   node docs/collab/grok/round2/run.mjs --quick --group A --seed 104729 --jobs 2 --resume
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, writeJson, readJson } from './lib/io.mjs';
import { RESULTS, ROUND2, GROUPS } from './lib/paths.mjs';

const args = parseArgs();
const t0 = Date.now();

function runNode(script, extra = []) {
  const r = spawnSync(process.execPath, [script, `--${args.mode}`, '--seed', String(args.seed), ...extra], {
    encoding: 'utf8',
    cwd: process.cwd(),
  });
  return r;
}

const baseline = runNode(join(ROUND2, 'check-baseline.mjs'));
if (baseline.status !== 0) {
  console.error(baseline.stderr || baseline.stdout);
  process.exit(baseline.status || 1);
}

const all = ['A', 'B', 'C', 'F', 'D', 'E', 'G', 'H', 'I'];
const groups = args.group ? [args.group] : all;
const results = {};

for (const g of groups) {
  const script = join(GROUPS, g, 'run.mjs');
  if (!existsSync(script)) {
    results[g] = { skipped: true, reason: 'not_implemented' };
    continue;
  }
  if (args.resume) {
    const prev = readJson(join(GROUPS, g, 'summary.json'));
    if (prev?.passed && prev.mode === args.mode) {
      results[g] = { resumed: true, passed: true, ms: 0 };
      continue;
    }
  }
  const r = runNode(script);
  results[g] = {
    status: r.status,
    stdout: (r.stdout || '').trim().split('\n').slice(-3),
    stderr: (r.stderr || '').trim().slice(0, 500),
    passed: r.status === 0,
  };
  if (r.status !== 0) {
    writeJson(join(RESULTS, `run-${args.mode}.json`), {
      mode: args.mode, seed: args.seed, node: process.version, baseline: JSON.parse(baseline.stdout),
      results, passed: false, elapsedMs: Date.now() - t0,
    });
    console.error(r.stderr || r.stdout);
    process.exit(r.status || 1);
  }
}

const log = {
  mode: args.mode,
  seed: args.seed,
  jobs: args.jobs,
  node: process.version,
  elapsedMs: Date.now() - t0,
  baseline: JSON.parse(baseline.stdout),
  results,
  passed: Object.values(results).every((x) => x.passed || x.skipped),
};
writeJson(join(RESULTS, `run-${args.mode}.json`), log);
console.log(JSON.stringify(log));
process.exit(log.passed ? 0 : 1);
