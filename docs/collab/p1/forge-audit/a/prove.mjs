#!/usr/bin/env node
/**
 * Group A proofs: resume seeds, holdout, deterministic rerun, chunk-merge,
 * jobs parallelism, corrupt/stale/abnormal failure.
 *   node docs/collab/p1/forge-audit/a/prove.mjs
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonical, HOLDOUT_SEED, RESUME_SEED, DEFAULT_SEED } from '../lib/cli.mjs';
import { sha256Text } from '../lib/hash.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const AUDIT = join(HERE, '..');
const REPO = join(AUDIT, '..', '..', '..', '..');
const RUNNER = join(AUDIT, 'run.mjs');
const failures = [];

function check(ok, msg) {
  if (ok) console.log(`PASS ${msg}`);
  else {
    failures.push(msg);
    console.error(`FAIL ${msg}`);
  }
}

function run(args, cacheDir) {
  return spawnSync(process.execPath, [RUNNER, ...args, '--cache-dir', cacheDir], {
    encoding: 'utf8',
    cwd: REPO,
    timeout: 180000,
  });
}

function parse(r) {
  const lines = (r.stdout || '').trim().split('\n').filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try { return JSON.parse(lines[i]); } catch { /* scan */ }
  }
  return null;
}

function strip(result) {
  if (!result) return null;
  const copy = structuredClone(result);
  delete copy.elapsedMs;
  delete copy.workers;
  delete copy.jobsUsed;
  if (copy.results) {
    for (const g of Object.values(copy.results)) {
      delete g.workers;
      delete g.jobsUsed;
      delete g.resumed;
    }
  }
  return copy;
}

const cacheDir = mkdtempSync(join(tmpdir(), 'p1-forge-a-prove-'));

const z = run(['--quick', '--group', 'Z', '--seed', String(DEFAULT_SEED)], cacheDir);
const zJson = parse(z);
check(z.status !== 0 && zJson?.passed === false && !zJson?.results?.Z?.skipped, 'unknown group Z fails');

if (!existsSync(join(AUDIT, 'b', 'run.mjs'))) {
  const missing = run(['--quick', '--group', 'B', '--seed', String(DEFAULT_SEED)], cacheDir);
  check(missing.status !== 0 && parse(missing)?.results?.B?.error === 'missing_group', 'missing group B fails');
}

const first = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED)], cacheDir);
const firstJson = parse(first);
check(first.status === 0 && firstJson?.passed === true && firstJson.seed === DEFAULT_SEED, 'seed 104729 group A');

const resume = run(['--quick', '--group', 'A', '--seed', String(RESUME_SEED), '--resume'], cacheDir);
const resumeJson = parse(resume);
check(
  resume.status === 0
    && resumeJson?.passed === true
    && resumeJson.seed === RESUME_SEED
    && resumeJson.results.A.seed === RESUME_SEED
    && resumeJson.results.A.resumed !== true,
  'resume seed 196613 recomputes instead of reusing 104729',
);
check(
  JSON.stringify(firstJson?.results?.A?.summary?.traces) !== JSON.stringify(resumeJson?.results?.A?.summary?.traces),
  'seed 196613 traces differ from 104729',
);

const resumeHit = run(['--quick', '--group', 'A', '--seed', String(RESUME_SEED), '--resume'], cacheDir);
const resumeHitJson = parse(resumeHit);
check(resumeHit.status === 0 && resumeHitJson?.results?.A?.resumed === true, 'exact resume hit for 196613');

const hold = run(['--quick', '--group', 'A', '--seed', String(HOLDOUT_SEED)], cacheDir);
const holdJson = parse(hold);
check(hold.status === 0 && holdJson?.seed === HOLDOUT_SEED && holdJson.passed === true, 'holdout seed 271828');
check(
  JSON.stringify(holdJson?.results?.A?.summary?.traces) !== JSON.stringify(firstJson?.results?.A?.summary?.traces),
  'holdout traces differ from tuning seed 104729',
);

const rerunA = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED), '--samples', '8'], mkdtempSync(join(tmpdir(), 'p1-a-rerun1-')));
const rerunB = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED), '--samples', '8'], mkdtempSync(join(tmpdir(), 'p1-a-rerun2-')));
check(
  JSON.stringify(strip(parse(rerunA))?.results?.A?.summary) === JSON.stringify(strip(parse(rerunB))?.results?.A?.summary),
  'deterministic rerun',
);

const whole = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED), '--samples', '8', '--jobs', '1'], mkdtempSync(join(tmpdir(), 'p1-a-whole-')));
const chunked = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED), '--samples', '8', '--jobs', '2'], mkdtempSync(join(tmpdir(), 'p1-a-chunk-')));
const wholeJson = parse(whole);
const chunkJson = parse(chunked);
const wholeTraces = wholeJson?.results?.A?.summary?.traces;
const chunkTraces = chunkJson?.results?.A?.summary?.traces;
check(chunked.status === 0 && JSON.stringify(wholeTraces) === JSON.stringify(chunkTraces), 'chunk-merge matches serial run');
check((chunkJson?.results?.A?.jobsUsed ?? 0) >= 2, 'jobs=2 actually starts two processes');

const corruptDir = mkdtempSync(join(tmpdir(), 'p1-a-corrupt-'));
const primed = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED)], corruptDir);
check(primed.status === 0, 'prime cache before corrupt test');
const cacheFiles = readdirSync(corruptDir).filter((n) => n.endsWith('.json') && !n.startsWith('latest-'));
check(cacheFiles.length >= 1, 'cache artifact written');
writeFileSync(join(corruptDir, cacheFiles[0]), '{not-json');
const corrupt = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED), '--resume'], corruptDir);
check(corrupt.status !== 0 && parse(corrupt)?.results?.A?.error === 'corrupt', 'corrupt cache fails');

const staleDir = mkdtempSync(join(tmpdir(), 'p1-a-stale-'));
const stalePrime = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED)], staleDir);
check(stalePrime.status === 0, 'prime cache before stale test');
const staleFiles = readdirSync(staleDir).filter((n) => n.endsWith('.json') && !n.startsWith('latest-'));
const stalePath = join(staleDir, staleFiles[0]);
const staleObj = JSON.parse(readFileSync(stalePath, 'utf8'));
staleObj.key.rulesHash = '0'.repeat(64);
const { checksum, ...rest } = staleObj;
staleObj.checksum = sha256Text(canonical(rest));
writeFileSync(stalePath, `${JSON.stringify(staleObj, null, 2)}\n`);
const stale = run(['--quick', '--group', 'A', '--seed', String(DEFAULT_SEED), '--resume'], staleDir);
check(stale.status !== 0 && parse(stale)?.results?.A?.error === 'stale', 'stale cache fails');

const abnormal = run([
  '--quick', '--group', 'A', '--seed', String(DEFAULT_SEED),
  '--strategy-params', '{"forceExit":true}',
], mkdtempSync(join(tmpdir(), 'p1-a-abort-')));
check(abnormal.status !== 0 && parse(abnormal)?.results?.A?.error === 'abnormal_exit', 'abnormal group exit fails');

if (failures.length) {
  console.error(JSON.stringify({ passed: false, failures }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  passed: true,
  seeds: { first: DEFAULT_SEED, resume: RESUME_SEED, holdout: HOLDOUT_SEED },
}));
