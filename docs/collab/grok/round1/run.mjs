#!/usr/bin/env node
/**
 * 从仓库根目录运行：
 *   node docs/collab/grok/round1/run.mjs --quick
 *   node docs/collab/grok/round1/run.mjs --full
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { RESULTS } from './lab/lib/paths.mjs';
import { runX01 } from './lab/x01.mjs';
import { runX02 } from './lab/x02.mjs';
import { runX03 } from './lab/x03.mjs';
import { runX04 } from './lab/x04.mjs';
import { runX05 } from './lab/x05.mjs';
import { runX06 } from './lab/x06.mjs';

const mode = process.argv.includes('--full') ? 'full' : 'quick';
const t0 = Date.now();
mkdirSync(RESULTS, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const baseline = spawnSync(process.execPath, ['docs/collab/grok/round1/check-baseline.mjs'], { encoding: 'utf8' });
assert(baseline.status === 0, `baseline failed: ${baseline.stderr || baseline.stdout}`);

const x01 = runX01();
assert(x01.samples.every((s) => s.matchComputed), 'sample mismatch');
assert(x01.orderReplay.patrolWood.total === 108, 'patrol 108');
assert(x01.orderReplay.featherLeather.total === 138, 'feather 138');

const x02 = runX02({ writeRecipes: true });
assert(x02.uniqueRecipes === 43758, '43758');
assert(x02.permWeighted === 9 ** 10, 'perm');
assert(x02.orderInvariant, 'order invariant');

const x03 = runX03();
assert(x03.namedCompare.length === 36, 'named compare');

const x04 = runX04();
assert(x04.replayFinal.formed, 'replay formed');
assert(x04.hammerNoWeightLoss, 'weight invariant');

const x05 = runX05({ quick: mode === 'quick' });
assert(x05.comparisons.length > 0, 'combat comparisons');

const x06 = runX06({ quick: mode === 'quick' });
assert(x06.classic.found, 'classic swallow');
assert(x06.oneStep.find((x) => x.id === 'no_ridge').found === false, 'ridge required');
assert(x06.qualifying > 0, 'some swallow recipes');

const log = {
  mode,
  node: process.version,
  elapsedMs: Date.now() - t0,
  baseline: JSON.parse(baseline.stdout.trim()),
  x01Ms: x01.elapsedMs,
  x02: { unique: x02.uniqueRecipes, perm: x02.permWeighted, ms: x02.elapsedMs },
  x03Ms: x03.elapsedMs,
  x04: { replayFit: x04.replayFinal.fit, ms: x04.elapsedMs },
  x05: { n: x05.n, ms: x05.elapsedMs },
  x06: { qualifying: x06.qualifying, coverage: x06.coverage, ms: x06.elapsedMs },
  passed: true,
};
writeFileSync(`${RESULTS}/run-${mode}.json`, `${JSON.stringify(log, null, 2)}\n`);
console.log(JSON.stringify(log));
