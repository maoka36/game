// Unified City-Life Verification Runner (`tests/run-city-life-all.mjs`, L15).
// Accepts `WORLD_URL` (default http://127.0.0.1:5180/docs/collab/gemini/world/index.html) and runs ALL L01–L15
// suites strictly in sequence using the default LIVE-ENEMY zero-parameter entry, exiting non-zero on ANY failure!

import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../../..');

const rawUrl = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html';
const liveUrlObj = new URL('/docs/collab/gemini/world/index.html', rawUrl);
liveUrlObj.searchParams.delete('noEnemies');
const LIVE_URL = liveUrlObj.toString();

const platformInfo = `${os.platform()} ${os.release()} (${os.arch()}) · Node ${process.version}`;

console.log('====================================================================');
console.log('Gemini P00 City-Life Verification Suite (L01–L15)');
console.log(`Platform: ${platformInfo}`);
console.log(`LIVE_WORLD_URL: ${LIVE_URL}`);
console.log('NOTE: Desktop headless Chromium CDP touch simulation; physical iOS/Android & Bilibili Toy NOT tested.');
console.log('====================================================================\n');

const groups = [
  {
    id: 'CityLife-B1-L01-L04',
    title: 'Pure Read-Only Facts, ROOMS.md Two-Room States, Colliding receiptNo, Conflict Guards & Immutability',
    script: resolve(here, 'check-city-life-b1.mjs'),
  },
  {
    id: 'CityLife-B2-L05-L08',
    title: 'Dawn Capital Patrol (Eileen), Pause/Resume Dialogue, Shop Round-Trip, Blur/Reload, 3 Viewports & 0 Idle Writes',
    script: resolve(here, 'check-city-life-b2.mjs'),
  },
  {
    id: 'CityLife-B3-L09-L12',
    title: 'Notebook Field-Visit Evidence, Bidirectional Guide, Follow-Up Deposit/Coop Lifecycle & Reload Checkpoints',
    script: resolve(here, 'check-city-life-b3.mjs'),
  },
  {
    id: 'CityLife-B4-L13-L15',
    title: 'Dual Pure-Fresh LIVE-Enemy Routes (Forward Ella & Reverse Ryan), 2-Sword Distinct Feel & 3-Viewport Audit',
    script: resolve(here, 'check-city-life-b4.mjs'),
  },
];

let passed = 0;
let failed = 0;

for (const g of groups) {
  console.log(`\n▶ [${g.id}] ${g.title}`);
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [g.script], {
    cwd: repoRoot,
    env: { ...process.env, WORLD_URL: LIVE_URL },
    stdio: 'inherit',
  });
  const ms = Date.now() - t0;
  if (r.status === 0) {
    passed += 1;
    console.log(`✔ [${g.id}] PASSED (${ms}ms)`);
  } else {
    failed += 1;
    console.error(`✘ [${g.id}] FAILED (exit ${r.status ?? 1}, ${ms}ms)`);
  }
}

console.log('\n====================================================================');
console.log(`FINAL CITY-LIFE RESULT: ${passed}/${groups.length} groups passed, ${failed} failed (${platformInfo})`);
console.log('====================================================================');

if (failed > 0) process.exit(1);
