// Unified World Continuity Verification Runner (C01–C15).
// Executes Codex's continuity-check.mjs (11/11) + Continuity Batches 1–3 (all LIVE-enemy zero-param runs!).
// Exits nonzero immediately if ANY group fails.
//
// Usage (with Vite serving repo root):
//   WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html" \
//   node docs/collab/gemini/world/tests/run-continuity-all.mjs

import { spawn } from 'node:child_process';
import os from 'node:os';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const BASE_URL = (() => {
  const u = new URL(process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
})();

const SUITES = [
  { id: 'Codex-Continuity-11', label: 'Codex 11-Case Continuity Check (Empty Key, 5 Null Subtrees, Live Meadow Reload)', file: 'docs/collab/codex/continuity/continuity-check.mjs', url: BASE_URL },
  { id: 'Continuity-B1-C01-C04', label: 'Empty/Write-Fail, Evidence Reconciliation, Conflict Guard, Cooldown Continuity & 2 Natural Respawns', file: 'docs/collab/gemini/world/tests/check-continuity-b1.mjs', url: BASE_URL },
  { id: 'Continuity-B2-C05-C08-C14', label: 'Spatial Anchors, 2-Segment Placeholder Consumer Hot-Swap, Wall LOS, Bounded Cache & 3-Viewport Touch/Media', file: 'docs/collab/gemini/world/tests/check-continuity-b2.mjs', url: BASE_URL },
  { id: 'Continuity-B3-C09-C13', label: 'Dawn Capital Street Loop, Chapter 1 & Dual Pure-Fresh LIVE-Enemy Routes (Ella & Ryan) + Veteran Guard', file: 'docs/collab/gemini/world/tests/check-continuity-b3.mjs', url: BASE_URL },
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
console.log(`Gemini World Continuity Verification Suite (C01–C15)`);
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
mkdirSync(join(__dir, '..', 'evidence'), { recursive: true });
writeFileSync(
  join(__dir, '..', 'evidence', 'continuity-summary-report.json'),
  JSON.stringify({ executedAt: new Date().toISOString(), envLabel, passed, failed, summary }, null, 2)
);

console.log(`\n====================================================================`);
console.log(`FINAL CONTINUITY RESULT: ${passed}/${summary.length} groups passed, ${failed} failed (${envLabel})`);
console.log(`====================================================================\n`);
if (failed > 0) process.exit(1);
