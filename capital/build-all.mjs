import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pages, buildPage } from './build-page.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const inputs = {};
for (const name of Object.keys(pages)) {
  const ids = await buildPage(name);
  const files = ids.map(id => id.split('?')[0]).filter(id => path.isAbsolute(id))
    .map(id => path.relative(root, id).split(path.sep).join('/'))
    .filter(file => !file.startsWith('../') && !file.startsWith('node_modules/'));
  inputs[name] = [...new Set(files)].sort();
}
// Build diagnostics only. Do not bundle paths or review tools into a player page.
for (const name of ['capital', 'next-play', 'second-play']) {
  const leaked = inputs[name].find(f => ['capital/next-blade/sandbox.js', 'capital/second-forge/demo.js'].includes(f));
  if (leaked) throw new Error(name + ' imports review code: ' + leaked);
}
await writeFile(path.join(root, 'dist/build-inputs.json'), JSON.stringify(inputs, null, 2) + '\n');
