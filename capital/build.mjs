// Build a standalone, subpath-safe HTML file. No CDN, remote font or runtime fetch.
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
const dir = fileURLToPath(new URL('.', import.meta.url));
const outDir = path.resolve(dir, '../dist/capital');
const result = await build({
  configFile: false,
  root: dir,
  base: './',
  build: {
    target: 'es2020', assetsInlineLimit: 100_000_000, write: false,
    rollupOptions: { input: path.join(dir, 'main.js'), output: { codeSplitting: false } },
  },
});
const entry = result.output.find(f => f.type === 'chunk' && f.isEntry);
if (!entry || result.output.length !== 1) throw new Error('Unexpected split assets in the offline game');
const source = await readFile(path.join(dir, 'index.html'), 'utf8');
const css = await readFile(path.join(dir, '../docs/collab/gemini/world/world.css'), 'utf8');
const license = await readFile(path.join(dir, 'pixel/art/FusionPixel-OFL.txt'), 'utf8');
const html = source.replace('</html>', () => '<!--\n' + license.replaceAll('-->', '-- >') + '\n-->\n</html>').replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<script type="module".*?<\/script>/, () => '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>');
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, 'index.html'), html);
// Static hosts and npm run preview start at the same standalone game.
await copyFile(path.join(outDir, 'index.html'), path.join(outDir, '..', 'index.html'));
await copyFile(path.join(dir, 'pixel/art/FusionPixel-OFL.txt'), path.join(outDir, 'FusionPixel-OFL.txt'));
console.log('Offline game', path.join(outDir, 'index.html'), Buffer.byteLength(html), 'bytes');
