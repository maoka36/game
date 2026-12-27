// Standalone Repeatable Round-3 Forge Research Verification Runner (F35).
// Runs ALL 6 Round-3 Forge Research groups (F01–F34) sequentially with nonzero exit on failure!
// Also preserves the existing Round-2 `run-all.mjs` unchanged for full open-world regression.
//
// Usage (with Vite serving repo root on port 5181 or custom WORLD_URL):
//   WORLD_URL="http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1" \
//   node docs/collab/gemini/world/tests/run-forge-all.mjs

import { spawn } from 'node:child_process';
import os from 'node:os';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1';

const SUITES = [
  { id: 'Forge-B1-F01-F06', label: 'Beginner Anvil, Foldable Kraft Slip, 10-Slot Composer, Heavy MinWeight & 4 Destinations', file: 'docs/collab/gemini/world/tests/check-forge-b1.mjs' },
  { id: 'Forge-B2-F07-F12', label: 'Light/Armor Silhouettes, Tap vs Hold, Quench/Hone, Single-Source Crit & Seeded Sparring Diff', file: 'docs/collab/gemini/world/tests/check-forge-b2.mjs' },
  { id: 'Forge-B3-F13-F18', label: '12 Mats/11 Samples/8 Alloys, Legacy Retro Grant, 3 Craftable Alloys & 3 White Feather Solutions', file: 'docs/collab/gemini/world/tests/check-forge-b3.mjs' },
  { id: 'Forge-B4-F19-F24', label: 'Independent Discovery, 2 Principled 燕返 Solutions, Glow-OFF Silhouette, Preset Naming & 3-Wielder Trial', file: 'docs/collab/gemini/world/tests/check-forge-b4.mjs' },
  { id: 'Forge-B5-F25-F30', label: 'Zero Affection Numbers, Sparring Trial, Small Guild Arc, Deferrable Armor Unlock, 5-Way Ledger & Pinned Goal', file: 'docs/collab/gemini/world/tests/check-forge-b5.mjs' },
  { id: 'Forge-B6-F31-F34', label: 'Claude Art Hooks, 3 Skippable Presentations, 4 Viewports Touch Audit & Legacy R2 Save Migration', file: 'docs/collab/gemini/world/tests/check-forge-b6.mjs' },
];

function runScript(relPath) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [join(ROOT, relPath)], {
      cwd: ROOT,
      env: { ...process.env, WORLD_URL },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (d) => process.stdout.write(d.toString()));
    child.stderr.on('data', (d) => process.stderr.write(d.toString()));
    child.on('close', (code) => resolve({ code, ms: Date.now() - t0 }));
  });
}

const envLabel = `${os.platform()} ${os.release()} (${os.arch()}) · Node ${process.version}`;
console.log(`\n====================================================================`);
console.log(`Gemini Round-3 Forge Research Verification Suite (F01–F36)`);
console.log(`Platform: ${envLabel}`);
console.log(`WORLD_URL: ${WORLD_URL}`);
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
  join(__dir, '..', 'evidence', 'forge-summary-report.json'),
  JSON.stringify({ executedAt: new Date().toISOString(), envLabel, passed, failed, summary }, null, 2)
);

console.log(`\n====================================================================`);
console.log(`FINAL FORGE RESULT: ${passed}/${summary.length} groups passed, ${failed} failed (${envLabel})`);
console.log(`====================================================================\n`);
if (failed > 0) process.exit(1);
