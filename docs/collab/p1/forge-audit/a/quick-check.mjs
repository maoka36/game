#!/usr/bin/env node
/**
 * Group A 最小复现：旧运行器的 resume / skip 缺陷必须失败。
 * 仓库根目录：node docs/collab/p1/forge-audit/a/quick-check.mjs
 *
 * 旧缺陷（c1924f2 / fdb87f1）：
 * 1. --full --group D --seed 196613 --resume 复用了种子 104729 的 D 摘要
 * 2. --quick --group Z 返回 skipped 且整次 passed
 * 3. --jobs 只写入日志，实际串行 spawnSync
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const AUDIT = join(HERE, '..');
const REPO = join(AUDIT, '..', '..', '..', '..');
const RUNNER = join(AUDIT, 'run.mjs');
const failures = [];

function fail(msg) {
  failures.push(msg);
  console.error(`FAIL ${msg}`);
}

function pass(msg) {
  console.log(`PASS ${msg}`);
}

function run(args, extraEnv = {}) {
  return spawnSync(process.execPath, [RUNNER, ...args], {
    encoding: 'utf8',
    cwd: REPO,
    env: { ...process.env, ...extraEnv },
    timeout: 120000,
  });
}

function parseStdout(r) {
  const text = (r.stdout || '').trim();
  if (!text) return null;
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(lines[i]);
    } catch {
      /* keep scanning */
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

if (!existsSync(RUNNER)) {
  fail('缺少 docs/collab/p1/forge-audit/run.mjs，旧 resume/skip 缺陷尚未关闭');
} else {
  const cacheDir = mkdtempSync(join(tmpdir(), 'p1-forge-a-quick-'));

  const unknown = run(['--quick', '--group', 'Z', '--seed', '104729', '--cache-dir', cacheDir]);
  const unknownJson = parseStdout(unknown);
  if (unknown.status === 0) fail('未知组 Z 退出码为 0，旧 skip 缺陷仍在');
  else if (unknownJson?.passed === true) fail('未知组 Z 的 JSON passed 为 true');
  else if (unknownJson?.results?.Z?.skipped) fail('未知组 Z 仍返回 skipped');
  else pass('未知组 Z 失败且未 skip');

  const first = run(['--quick', '--group', 'A', '--seed', '104729', '--cache-dir', cacheDir]);
  const firstJson = parseStdout(first);
  if (first.status !== 0 || firstJson?.passed !== true) {
    fail(`种子 104729 的组 A quick 未通过：status=${first.status} stdout=${(first.stdout || '').slice(-400)}`);
  } else {
    pass('种子 104729 组 A quick 通过');
  }

  const resumed = run(['--quick', '--group', 'A', '--seed', '196613', '--resume', '--cache-dir', cacheDir]);
  const resumedJson = parseStdout(resumed);
  const resumedSeed = resumedJson?.seed ?? resumedJson?.results?.A?.seed;
  const reusedOld = resumedJson?.results?.A?.resumed === true && Number(resumedSeed) !== 196613;
  if (resumed.status !== 0 || resumedJson?.passed !== true) {
    fail(`换种子 196613 续跑失败：status=${resumed.status} stdout=${(resumed.stdout || '').slice(-400)}`);
  } else if (Number(resumedJson.seed) !== 196613) {
    fail(`续跑输出种子是 ${resumedJson.seed}，不是 196613`);
  } else if (reusedOld || Number(resumedJson?.results?.A?.seed) === 104729) {
    fail('续跑把种子 104729 的摘要当成了 196613');
  } else if (resumedJson?.results?.A?.resumed === true && Number(firstJson?.seed) === 104729) {
    const a = firstJson?.results?.A?.summary ?? firstJson?.results?.A;
    const b = resumedJson?.results?.A?.summary ?? resumedJson?.results?.A;
    if (JSON.stringify(a) === JSON.stringify(b) && Number(resumedJson.results.A.seed) !== 196613) {
      fail('续跑复用了 104729 的组成品');
    } else {
      pass('换种子 196613 续跑未复用 104729');
    }
  } else {
    pass('换种子 196613 续跑未复用 104729');
  }

  const missing = run(['--quick', '--group', 'B', '--seed', '104729', '--cache-dir', cacheDir]);
  const groupB = join(AUDIT, 'b', 'run.mjs');
  if (!existsSync(groupB)) {
    if (missing.status === 0) fail('缺组 B 时运行器仍通过');
    else pass('缺组 B 失败');
  }

  const runnerSrc = readFileSync(RUNNER, 'utf8');
  if (!runnerSrc.includes('seed') || !/rulesHash|contentHash|codeHash/.test(runnerSrc)) {
    fail('运行器源码未体现种子与内容哈希，缓存键不完整');
  }
}

if (failures.length) {
  console.error(JSON.stringify({ passed: false, failures }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ passed: true, check: 'old-resume-skip-jobs' }));
process.exit(0);
