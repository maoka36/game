#!/usr/bin/env node
/**
 * P1 forge audit runner.
 *   node docs/collab/p1/forge-audit/run.mjs --quick --group A --seed 104729
 */
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cacheKey, inspectLatest, readCache, writeCache } from './lib/cache.mjs';
import { BASELINE, KNOWN_GROUPS, canonical, parseArgs } from './lib/cli.mjs';
import { codeHash, rulesHash } from './lib/hash.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..', '..');

function fail(payload, code = 1) {
  const out = { ...payload, passed: false };
  console.log(JSON.stringify(out));
  process.exit(code);
}

function parseGroupStdout(text) {
  const lines = String(text || '').trim().split('\n').filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(lines[i]);
    } catch {
      /* scan upward */
    }
  }
  return null;
}

function readCaptured(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
}

function runGroupProcess(script, args) {
  return new Promise((resolve) => {
    // Capture to files so a large summary is not truncated when a group
    // writes JSON and immediately calls process.exit() on a pipe.
    const dir = mkdtempSync(join(tmpdir(), 'p1-forge-audit-stdio-'));
    const stdoutPath = join(dir, 'stdout');
    const stderrPath = join(dir, 'stderr');
    const stdoutFd = openSync(stdoutPath, 'w');
    const stderrFd = openSync(stderrPath, 'w');
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      try { closeSync(stdoutFd); } catch { /* already closed */ }
      try { closeSync(stderrFd); } catch { /* already closed */ }
      const stdout = payload.stdout ?? readCaptured(stdoutPath);
      const stderr = payload.stderr ?? readCaptured(stderrPath);
      rmSync(dir, { recursive: true, force: true });
      resolve({ ...payload, stdout, stderr });
    };
    const child = spawn(process.execPath, [script, ...args], {
      cwd: REPO,
      env: process.env,
      stdio: ['ignore', stdoutFd, stderrFd],
    });
    child.on('error', (err) => {
      finish({ status: 1, signal: null, pid: child.pid, stdout: '', stderr: String(err), spawnError: true });
    });
    child.on('close', (status, signal) => {
      finish({ status, signal, pid: child.pid });
    });
  });
}

async function pool(items, jobs, worker) {
  const out = new Array(items.length);
  let next = 0;
  async function runOne() {
    while (next < items.length) {
      const i = next++;
      out[i] = await worker(items[i], i);
    }
  }
  const n = Math.max(1, Math.min(jobs, items.length || 1));
  await Promise.all(Array.from({ length: n }, runOne));
  return out;
}

function groupArgs(args, group, chunk, chunks) {
  const modeFlag = args.mode === 'full' ? '--full' : '--quick';
  return [
    modeFlag,
    '--seed', String(args.seed),
    '--samples', String(args.samples),
    '--jobs', '1',
    '--chunk', String(chunk),
    '--chunks', String(chunks),
    '--strategy-version', args.strategyVersion,
    '--strategy-params', JSON.stringify(args.strategyParams ?? {}),
  ];
}

function validateGroupResult(result, args, group, chunk, chunks) {
  if (!result || typeof result !== 'object') return 'missing_json';
  if (result.group !== group) return 'group_mismatch';
  if (Number(result.seed) !== Number(args.seed)) return 'seed_mismatch';
  if (Number(result.samples) !== Number(args.samples)) return 'samples_mismatch';
  if (result.strategyVersion !== args.strategyVersion) return 'strategy_mismatch';
  if (canonical(result.strategyParams ?? {}) !== canonical(args.strategyParams ?? {})) return 'params_mismatch';
  if (Number(result.chunk) !== Number(chunk) || Number(result.chunks) !== Number(chunks)) return 'chunk_mismatch';
  if (typeof result.passed !== 'boolean') return 'passed_missing';
  return null;
}

function mergeChunks(group, args, chunkResults) {
  const traces = [];
  for (const part of chunkResults) {
    const list = part.summary?.traces;
    if (Array.isArray(list)) traces.push(...list);
  }
  traces.sort((a, b) => a.i - b.i);
  const passed = chunkResults.every((p) => p.passed === true);
  return {
    group,
    mode: args.mode,
    seed: args.seed,
    samples: args.samples,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    chunk: 0,
    chunks: 1,
    passed,
    summary: {
      mergedFrom: chunkResults.length,
      traces,
      digest: chunkResults.map((p) => p.summary?.digest ?? null),
      smoke: chunkResults[0]?.summary?.smoke ?? null,
    },
  };
}

async function runOneGroup(group, args, hashes, cacheDir) {
  if (!KNOWN_GROUPS.includes(group)) {
    return { group, passed: false, error: 'unknown_group' };
  }
  const script = join(HERE, group.toLowerCase(), 'run.mjs');
  if (!existsSync(script)) {
    return { group, passed: false, error: 'missing_group' };
  }

  const keyInfo = cacheKey({
    codeHash: hashes.codeHash,
    rulesHash: hashes.rulesHash,
    baseline: BASELINE,
    group,
    sampleSize: args.samples,
    seed: args.seed,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    mode: args.mode,
  });

  if (args.resume) {
    const hit = readCache(cacheDir, keyInfo);
    if (hit.status === 'hit') {
      if (hit.artifact.result.passed !== true) {
        return { group, passed: false, error: 'cached_failure', seed: args.seed };
      }
      return { ...hit.artifact.result, resumed: true, seed: args.seed, group };
    }
    if (hit.status === 'corrupt' || hit.status === 'stale' || hit.status === 'abnormal') {
      return { group, passed: false, error: hit.status, reason: hit.reason, seed: args.seed };
    }
    const latest = inspectLatest(cacheDir, group, args.mode, keyInfo);
    if (latest.status === 'corrupt') {
      return { group, passed: false, error: 'corrupt', reason: latest.reason, seed: args.seed };
    }
    // A different seed or sample size is a miss, not a reuse. Recompute.
  }

  const chunks = args.jobs > 1 ? args.jobs : 1;
  const jobs = [];
  for (let chunk = 0; chunk < chunks; chunk++) {
    jobs.push({ chunk, chunks });
  }

  const workers = [];
  const chunkResults = await pool(jobs, args.jobs, async ({ chunk, chunks: total }) => {
    const proc = await runGroupProcess(script, groupArgs(args, group, chunk, total));
    workers.push({ pid: proc.pid, chunk, status: proc.status, signal: proc.signal });
    if (proc.signal || proc.status !== 0) {
      return {
        group,
        seed: args.seed,
        passed: false,
        error: 'abnormal_exit',
        status: proc.status,
        signal: proc.signal,
        stderr: (proc.stderr || '').slice(0, 500),
        chunk,
        chunks: total,
      };
    }
    const parsed = parseGroupStdout(proc.stdout);
    const bad = validateGroupResult(parsed, args, group, chunk, total);
    if (bad) {
      return {
        group,
        seed: args.seed,
        passed: false,
        error: 'invalid_group_output',
        reason: bad,
        chunk,
        chunks: total,
      };
    }
    return parsed;
  });

  const failed = chunkResults.find((r) => r.passed !== true || r.error);
  if (failed) {
    return {
      group,
      seed: args.seed,
      passed: false,
      error: failed.error || 'group_failed',
      reason: failed.reason,
      status: failed.status,
      workers,
    };
  }

  const merged = chunks === 1 ? chunkResults[0] : mergeChunks(group, args, chunkResults);
  if (chunks > 1) {
    const traces = merged.summary.traces || [];
    if (traces.length !== args.samples) {
      return { group, seed: args.seed, passed: false, error: 'chunk_merge_mismatch', got: traces.length };
    }
  }
  writeCache(cacheDir, keyInfo, { ...merged, resumed: false }, 0);
  return { ...merged, resumed: false, workers, jobsUsed: new Set(workers.map((w) => w.pid)).size };
}

const args = parseArgs();
const t0 = Date.now();
const cacheDir = args.cacheDir || join(tmpdir(), 'p1-forge-audit-cache');
const hashes = { codeHash: codeHash(), rulesHash: rulesHash() };

if (args.samples < 0) {
  fail({ mode: args.mode, seed: args.seed, error: 'invalid_samples' });
}

let groups;
if (args.group != null && args.group !== '') {
  const g = args.group.toUpperCase();
  if (!KNOWN_GROUPS.includes(g) || args.group.length !== 1) {
    fail({
      mode: args.mode,
      seed: args.seed,
      jobs: args.jobs,
      samples: args.samples,
      baseline: BASELINE,
      ...hashes,
      results: { [args.group]: { passed: false, error: 'unknown_group' } },
      error: 'unknown_group',
    });
  }
  groups = [g];
} else {
  groups = [...KNOWN_GROUPS];
}

const results = {};
const groupOut = await pool(groups, args.group ? 1 : args.jobs, async (g) => runOneGroup(g, args, hashes, cacheDir));
for (let i = 0; i < groups.length; i++) results[groups[i]] = groupOut[i];

const passed = groups.every((g) => results[g]?.passed === true && !results[g]?.skipped);
const log = {
  mode: args.mode,
  seed: args.seed,
  jobs: args.jobs,
  samples: args.samples,
  strategyVersion: args.strategyVersion,
  strategyParams: args.strategyParams ?? {},
  baseline: BASELINE,
  ...hashes,
  elapsedMs: Date.now() - t0,
  results,
  passed,
};
console.log(JSON.stringify(log));
process.exit(passed ? 0 : 1);
