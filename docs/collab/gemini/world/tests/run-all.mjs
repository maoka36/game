// Unified Repeatable End-to-End Verification Runner (W45) for `/docs/collab/gemini/world/index.html` + Round-1 `/docs/collab/gemini/index.html`.
// Runs EVERY test group sequentially with clear per-group pass/fail output, writes `evidence/summary-report.json`, and exits nonzero on ANY failure!
//
// Usage (after starting `npm run dev` or Vite on port 5180):
//   WORLD_URL=http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1 \
//   PROTO_URL=http://127.0.0.1:5180/docs/collab/gemini/index.html \
//   node docs/collab/gemini/world/tests/run-all.mjs

import { spawn } from 'node:child_process';
import os from 'node:os';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';
const PROTO_URL = process.env.PROTO_URL || 'http://127.0.0.1:5180/docs/collab/gemini/index.html';

const SUITES = [
  { id: 'Batch1-W01-W06', label: 'Movement, License, Walkable Shop, B1-B3 Collisions & Real-Touch J1', file: 'docs/collab/gemini/world/tests/check-batch1.mjs' },
  { id: 'Batch2-W07-W12', label: '80% Viewport, Facing/Wall Reachability, Guild Nora, Bran & Lea Pathing', file: 'docs/collab/gemini/world/tests/check-batch2.mjs' },
  { id: 'Batch3-W13-W18', label: 'Single Pricing (8 Cases + Unformed), Anvil Forge, Immutable MakerMark & Bran Sword', file: 'docs/collab/gemini/world/tests/check-batch3.mjs' },
  { id: 'Batch4-W19-W24', label: 'West Bridge Live Wolves, Lea & Bran Escorts, 3 Reload Checkpoints & Guard Repair', file: 'docs/collab/gemini/world/tests/check-batch4.mjs' },
  { id: 'Batch5-W25-W30', label: 'Windmill Mira, East Bridge, Mine Cave Reload, Parchment Map & Real-Touch J2/J3/J4 + Live Enemies', file: 'docs/collab/gemini/world/tests/check-batch5.mjs' },
  { id: 'Batch6-W31-W36', label: 'Paged 8-Slot Bag Safe Shrink, Multi-Cancel Re-Drag, Full-Bag Ground Drop & Unified Ledger', file: 'docs/collab/gemini/world/tests/check-batch6.mjs' },
  { id: 'Batch7-W37-W42', label: 'Guild D->C->B, Caravan Purchase, Mira Reorder, Apprentice Shift & Full World-Change Loop', file: 'docs/collab/gemini/world/tests/check-batch7.mjs' },
  { id: 'Batch8-W43-W47', label: 'Storage Resilience, 4 Mobile Viewports Touch Audit & Live-Enemy Stress/Perf/Leak Check', file: 'docs/collab/gemini/world/tests/check-batch8.mjs' },
  { id: 'Round1-G01-G24-W36', label: 'Round-1 Standalone Entry Full Suite + Batch 4 Opening + All 8 Findings (#01-#08) Regression', file: 'docs/collab/gemini/tests/run-all.mjs' },
];

function runScript(relPath) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [join(ROOT, relPath)], {
      cwd: ROOT,
      env: { ...process.env, WORLD_URL, PROTO_URL },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { const s = d.toString(); out += s; process.stdout.write(s); });
    child.stderr.on('data', (d) => { const s = d.toString(); err += s; process.stderr.write(s); });
    child.on('close', (code) => {
      resolve({ code, ms: Date.now() - t0, out, err });
    });
  });
}

const envLabel = `${os.platform()} ${os.release()} (${os.arch()}) · Node ${process.version}`;
console.log(`\n====================================================================`);
console.log(`Gemini World Exploration Unified Verification Suite (W01–W48)`);
console.log(`Platform: ${envLabel}`);
console.log(`WORLD_URL: ${WORLD_URL}`);
console.log(`PROTO_URL: ${PROTO_URL}`);
console.log(`NOTE: Desktop headless Chromium CDP touch simulation; NOT tested on real phones or Bilibili Toy.`);
console.log(`====================================================================\n`);

const summary = [];
for (const s of SUITES) {
  console.log(`\n▶ [${s.id}] ${s.label}`);
  const r = await runScript(s.file);
  const pass = r.code === 0;
  summary.push({ id: s.id, label: s.label, pass, ms: r.ms, exitCode: r.code });
  console.log(pass ? `✔ [${s.id}] PASSED (${r.ms}ms)` : `✘ [${s.id}] FAILED (exit ${r.code}, ${r.ms}ms)`);
}

const passed = summary.filter((x) => x.pass).length;
const failed = summary.filter((x) => !x.pass).length;
writeFileSync(
  join(__dir, '..', 'evidence', 'summary-report.json'),
  JSON.stringify({ executedAt: new Date().toISOString(), envLabel, passed, failed, summary }, null, 2)
);

console.log(`\n====================================================================`);
console.log(`FINAL RESULT: ${passed}/${summary.length} groups passed, ${failed} failed (${envLabel})`);
console.log(`====================================================================\n`);
if (failed > 0) process.exit(1);
