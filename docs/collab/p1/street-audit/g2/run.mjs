import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const oldRoot = process.env.OLD_ROOT || '/tmp/street-audit/old';
const newRoot = process.env.NEW_ROOT || '/tmp/street-audit/new';

function run(script, root) {
  const r = spawnSync(process.execPath, [join(here, script), '--root', root], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run('old/run.mjs', oldRoot);
run('new/run.mjs', newRoot);
