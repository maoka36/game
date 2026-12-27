// Unified Round-4 Rework Verification Runner (R01–R24).
// Executes Codex's order-check.mjs (43/43) + ALL 6 Round-4 rework suites (including LIVE-enemy no-param runs!).
// Exits nonzero immediately if ANY group fails.
//
// Usage (with Vite serving repo root):
//   WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html" \
//   node docs/collab/gemini/world/tests/run-rework-all.mjs

import { spawn } from 'node:child_process';
import os from 'node:os';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const BASE_URL = (process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html').replace(/\?noEnemies=1$/, '');
const CAL_URL = `${BASE_URL}${BASE_URL.includes('?') ? '&' : '?'}noEnemies=1`;

const SUITES = [
  { id: 'Order-Check-43', label: 'Codex 43-case Alloy & Order Rule Matrix', file: 'docs/collab/codex/rework/order-check.mjs', url: CAL_URL },
  { id: 'Rework-B1-R01-R04', label: 'Block 0-Mat/0-Hit Exploits, Atomic Commit, Exact Rational Alloy & Order Lifecycle', file: 'docs/collab/gemini/world/tests/check-rework-b1.mjs', url: CAL_URL },
  { id: 'Rework-B2-R05-R08', label: 'Single Inventory/Wild Loot (LIVE Enemies), Full-Bag Conservation, FIFO Caravan & Finn Mastery', file: 'docs/collab/gemini/world/tests/check-rework-b2.mjs', url: BASE_URL },
  { id: 'Rework-B3-R09-R12', label: 'Mid-Forge Full Resume, Corrupted Save Sanitizer, Lock Protection & Spoiler-Free Onboarding', file: 'docs/collab/gemini/world/tests/check-rework-b3.mjs', url: CAL_URL },
  { id: 'Rework-B4-R13-R16', label: 'Unified Live/Sparring Combat (LIVE Enemies), 3x3 12s/90s Matrix, Canvas/CSS Hooks & Real-Walk Attribution', file: 'docs/collab/gemini/world/tests/check-rework-b4.mjs', url: BASE_URL },
  { id: 'Rework-B5-R17-R20', label: 'Real-Event Reactions, 3-Stage Small Guild Growth, Right to Pause & Dual LIVE-Enemy Fresh Routes', file: 'docs/collab/gemini/world/tests/check-rework-b5.mjs', url: BASE_URL },
  { id: 'Rework-B6-R22', label: '4 Viewports Touch, Drag/2nd-Finger/Cancel, Settings Real Behavior, J1-J4 (LIVE Enemies) & Perf Sampling', file: 'docs/collab/gemini/world/tests/check-rework-b6.mjs', url: BASE_URL },
  { id: 'Save-Durability-S1-S2', label: 'S1 Incompatible/Corrupt Save Protection & S2 Overworld Weapon Durability Persistence (LIVE Enemies)', file: 'docs/collab/gemini/world/tests/check-save-durability.mjs', url: BASE_URL },
];

function runScript(relPath, url) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [join(ROOT, relPath)], {
      cwd: ROOT,
      env: { ...process.env, WORLD_URL: url },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (d) => process.stdout.write(d.toString()));
    child.stderr.on('data', (d) => process.stderr.write(d.toString()));
    child.on('close', (code) => resolve({ code, ms: Date.now() - t0 }));
  });
}

const envLabel = `${os.platform()} ${os.release()} (${os.arch()}) · Node ${process.version}`;
console.log(`\n====================================================================`);
console.log(`Gemini Round-4 Rework Verification Suite (R01–R24)`);
console.log(`Platform: ${envLabel}`);
console.log(`LIVE_WORLD_URL: ${BASE_URL}`);
console.log(`NOTE: Desktop headless Chromium CDP touch simulation; physical iOS/Android & Bilibili Toy NOT tested.`);
console.log(`====================================================================\n`);

const summary = [];
for (const s of SUITES) {
  console.log(`\n▶ [${s.id}] ${s.label}`);
  const r = await runScript(s.file, s.url);
  const pass = r.code === 0;
  summary.push({ id: s.id, label: s.label, pass, ms: r.ms, exitCode: r.code });
  console.log(pass ? `✔ [${s.id}] PASSED (${r.ms}ms)` : `✘ [${s.id}] FAILED (exit ${r.code}, ${r.ms}ms)`);
}

const passed = summary.filter((x) => x.pass).length;
const failed = summary.filter((x) => !x.pass).length;
writeFileSync(
  join(__dir, '..', 'evidence', 'rework-summary-report.json'),
  JSON.stringify({ executedAt: new Date().toISOString(), envLabel, passed, failed, summary }, null, 2)
);

console.log(`\n====================================================================`);
console.log(`FINAL REWORK RESULT: ${passed}/${summary.length} groups passed, ${failed} failed (${envLabel})`);
console.log(`====================================================================\n`);
if (failed > 0) process.exit(1);
