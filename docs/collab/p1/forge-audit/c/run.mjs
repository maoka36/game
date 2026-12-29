#!/usr/bin/env node
/**
 * Group C · 手机触控实测入口
 *   node docs/collab/p1/forge-audit/c/run.mjs --quick --seed 104729
 *   node docs/collab/p1/forge-audit/run.mjs --quick --group C --seed 104729
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../lib/cli.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..', '..', '..');
const args = parseArgs();

function emit(payload, code) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
  process.exit(code);
}

if (!existsSync(join(REPO, 'dist', 'index.html'))) {
  emit({
    group: 'C',
    mode: args.mode,
    seed: args.seed,
    samples: args.samples,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    chunk: args.chunk,
    chunks: args.chunks,
    passed: false,
    summary: { error: 'missing dist/index.html; run npm run build' },
  }, 1);
}

const py = spawnSync('python3', [
  join(HERE, 'suite.py'),
  args.mode === 'full' ? '--full' : '--quick',
  '--seed', String(args.seed),
  '--samples', String(args.samples),
  '--jobs', String(args.jobs),
  '--chunk', String(args.chunk),
  '--chunks', String(args.chunks),
  '--strategy-version', args.strategyVersion,
  '--strategy-params', JSON.stringify(args.strategyParams ?? {}),
], {
  cwd: REPO,
  encoding: 'utf8',
  env: process.env,
  timeout: args.mode === 'full' ? 600000 : 180000,
});

if (py.stderr) process.stderr.write(py.stderr);
const lines = String(py.stdout || '').trim().split('\n').filter(Boolean);
let parsed = null;
for (let i = lines.length - 1; i >= 0; i--) {
  try { parsed = JSON.parse(lines[i]); break; } catch { /* scan */ }
}
if (!parsed) {
  emit({
    group: 'C',
    mode: args.mode,
    seed: args.seed,
    samples: args.samples,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    chunk: args.chunk,
    chunks: args.chunks,
    passed: false,
    summary: { error: 'suite_no_json', status: py.status, stdout: String(py.stdout || '').slice(-400) },
  }, 1);
}
parsed.group = 'C';
parsed.mode = args.mode;
parsed.seed = args.seed;
parsed.samples = args.samples;
parsed.strategyVersion = args.strategyVersion;
parsed.strategyParams = args.strategyParams ?? {};
parsed.chunk = args.chunk;
parsed.chunks = args.chunks;
emit(parsed, parsed.passed === true && py.status === 0 ? 0 : 1);
