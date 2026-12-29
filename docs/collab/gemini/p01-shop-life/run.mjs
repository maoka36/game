#!/usr/bin/env node
// Task 13: Single-command P01 Shop-Life verification entrypoint.
// Usage:
//   node docs/collab/gemini/p01-shop-life/run.mjs            # Runs all pure logic, 3-day scenarios, 6x5 matrix, 1,000-seed fuzzing, trace export & static checks
//   node docs/collab/gemini/p01-shop-life/run.mjs --browser  # Additionally runs headless Chrome CDP 3-viewport touch demo + read-only /capital/ smoke test

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runThreeDayScenarios } from './src/scenarios.js';
import { FORBIDDEN_REAL_STORAGE_KEYS } from './src/journal.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dir, '..', '..', '..', '..');
const WITH_BROWSER = process.argv.includes('--browser');

function runNodeScript(relPath, args = []) {
  const full = join(__dir, relPath);
  console.log(`\n=== Running ${relPath} ===`);
  execFileSync(process.execPath, [full, ...args], { stdio: 'inherit', cwd: REPO_ROOT });
}

console.log('===================================================================');
console.log('  Gemini P01 · 七号铺的第二天 — 一键全量复跑与验收 (run.mjs)');
console.log('===================================================================');

// 1) Re-run all 3 core logic / matrix / 1,000-seed test suites
runNodeScript('tests/check-batch1.mjs');
runNodeScript('tests/check-batch2.mjs');
runNodeScript('tests/check-batch3.mjs');

// 2) Export compact 3-day state trajectory artifact (`data/three-day-trace.json`)
console.log('\n=== Generating 3-Day State Trajectory (data/three-day-trace.json) ===');
const scenariosBundle = runThreeDayScenarios();
const trajectory = {
  schemaVersion: 'p01-three-day-trace-v1',
  sourceTag: 'synthetic_fixture',
  note: '由固定种子场景推演生成，展示 Day 1 -> Day 2 -> Day 3 状态轨迹、跨日留存与顺序无关性。',
  scenarios: scenariosBundle.scenarios.map((sc) => ({
    scenarioId: sc.scenarioId,
    title: sc.title,
    seed: sc.seed,
    steps: sc.trace.map((step, idx) => ({
      index: idx + 1,
      day: step.dayNumber,
      phase: step.phase,
      step: step.step,
      quietMorning: step.isQuietMorning,
      operatingWithoutTasks: step.operatingWithoutTasks,
      gold: step.gold,
      cashConserved: step.cashConserved,
      firstPatrolVerified: step.milestones.firstPatrolVerified,
      patrolBeforeGreven: step.milestones.patrolBeforeGreven,
      registerState: step.roomDisplays.registerState,
      rackState: step.roomDisplays.rackState,
      carryOver: step.carryOver,
      unverifiedFlagsCount: step.unverifiedFlags.length,
    })),
  })),
};
mkdirSync(join(__dir, 'data'), { recursive: true });
writeFileSync(join(__dir, 'data', 'three-day-trace.json'), JSON.stringify(trajectory, null, 2) + '\n', 'utf8');
console.log(`  ✅ PASS  Wrote data/three-day-trace.json (${trajectory.scenarios.length} scenarios)`);

// 3) Static artifact & isolation verification
console.log('\n=== Checking Deliverables & Storage Isolation ===');
const requiredFiles = [
  'README.md',
  'PROGRESS.md',
  'MIGRATION.md',
  'INTEGRATE.md',
  'data/scenarios-3day.json',
  'data/three-day-trace.json',
  'data/failures.json',
  'data/demo-touch-report.json',
  'demo/index.html',
  'demo/demo.css',
  'demo/demo.js',
  'reports/smoke-before.md',
  'reports/smoke-after.md',
  'screenshots/demo-day1-320x568.png',
  'screenshots/demo-events-320x568.png',
  'screenshots/demo-day2-carryover-390x844.png',
  'screenshots/demo-reactions-844x390.png',
  'tests/check-demo-touch.mjs',
  'tests/smoke-capital.mjs',
];
for (const rel of requiredFiles) {
  const full = join(__dir, rel);
  assert.ok(existsSync(full), `Missing required deliverable: ${rel}`);
}

// Verify demo JS NEVER writes to any forbidden real browser storage key
const demoJsText = readFileSync(join(__dir, 'demo', 'demo.js'), 'utf8');
for (const realKey of FORBIDDEN_REAL_STORAGE_KEYS) {
  assert.ok(
    !new RegExp(`localStorage\\.(?:setItem|removeItem)\\(\\s*['"\`]${realKey}`).test(demoJsText),
    `Demo must never write to real storage key: ${realKey}`
  );
}
// Verify failures.json has zero failures across 1,000 seeds
const failuresData = JSON.parse(readFileSync(join(__dir, 'data', 'failures.json'), 'utf8'));
assert.equal(failuresData.totalSeeds, 1000);
assert.equal(failuresData.failedSeeds, 0);
console.log(`  ✅ PASS  All ${requiredFiles.length} core deliverables present, zero real-save writes, 1000/1000 seeds clean.`);

// 4) Optional real Chrome CDP browser checks (`--browser`)
if (WITH_BROWSER) {
  runNodeScript('tests/check-demo-touch.mjs');
  runNodeScript('tests/smoke-capital.mjs', [REPO_ROOT, 'after']);
} else {
  console.log('\n  ℹ️  Browser CDP checks skipped in pure-Node mode. Run with `--browser` (outside loopback sandbox) to re-run 3-viewport touch demo & /capital/ smoke.');
}

console.log('\n✅ ALL P01 SHOP-LIFE CHECKS PASSED (exit 0).');
