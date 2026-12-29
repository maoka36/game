import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAudit } from '../lib/run-audit.mjs';
import { NEW_SHA } from '../lib/measure.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv.includes('--root')
  ? process.argv[process.argv.indexOf('--root') + 1]
  : '/tmp/street-audit/new';

const result = await runAudit([
  process.argv[0],
  process.argv[1],
  '--ver', 'new',
  '--sha', NEW_SHA,
  '--root', root,
  '--out', here,
]);
console.log(JSON.stringify({
  ver: result.ver, sha: result.sha, seed: result.seed,
  sampleCount: result.sampleCount, overall: result.simClearance.overall,
  drawOverall: result.draw?.worst?.overall || null, failureCount: result.failureCount,
}, null, 2));
