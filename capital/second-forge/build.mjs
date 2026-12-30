// Builds `capital/second-forge` standalone interactive demo into ONE offline file:
//   dist/second-forge/index.html
// Leaves dist/capital, dist/next-play, and root index.html untouched.

import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const dir = fileURLToPath(new URL('.', import.meta.url));
const outDir = path.resolve(dir, '../../dist/second-forge');

const result = await build({
  configFile: false,
  root: path.resolve(dir, '..'),
  base: './',
  logLevel: 'warn',
  build: {
    target: 'es2020',
    assetsInlineLimit: 100_000_000,
    write: false,
    rollupOptions: {
      input: path.join(dir, 'demo.js'),
      output: { codeSplitting: false },
    },
  },
});

const entry = result.output.find((f) => f.type === 'chunk' && f.isEntry);
if (!entry || result.output.length !== 1) {
  throw new Error('Unexpected split assets: ' + result.output.map((f) => f.fileName));
}

const [source, worldCss, fontLicense] = await Promise.all([
  readFile(path.join(dir, 'index.html'), 'utf8'),
  readFile(path.join(dir, '../../docs/collab/gemini/world/world.css'), 'utf8'),
  readFile(path.join(dir, '../pixel/art/FusionPixel-OFL.txt'), 'utf8'),
]);

const html = source
  .replace('<link rel="stylesheet" href="../../docs/collab/gemini/world/world.css">', () => `<style>${worldCss}</style>`)
  .replace('<script type="module" src="./demo.js"></script>', () => `<script type="module">${entry.code.replace(/<\/script/gi, '<\\/script')}</script>`)
  .replace('</html>', () => `<!--\n${fontLicense.replaceAll('-->', '-- >')}\n-->\n</html>`);

await mkdir(outDir, { recursive: true });
const outFile = path.join(outDir, 'index.html');
await writeFile(outFile, html);
console.log('Second-forge demo built:', outFile, Buffer.byteLength(html), 'bytes');
