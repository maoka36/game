// Builds the trial page as one offline file. The game's own page and the packed index.html at the root stay untouched.
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const play = process.argv.includes('--play');
const dir = fileURLToPath(new URL('.', import.meta.url)), out = path.resolve(dir, play ? '../../dist/next-play' : '../../dist/next-blade');
const result = await build({ configFile: false, root: path.resolve(dir, '..'), base: './', logLevel: 'warn', build: { target: 'es2020', assetsInlineLimit: 100_000_000, write: false, rollupOptions: { input: path.join(dir, play ? 'play.js' : 'main.js'), output: { codeSplitting: false } } } });
const entry = result.output.find(f => f.type === 'chunk' && f.isEntry);
if (!entry || result.output.length !== 1) throw new Error('Unexpected split assets: ' + result.output.map(f => f.fileName));
const [source, css, a, b] = await Promise.all(['index.html', '../../docs/collab/gemini/world/world.css', '../pixel/art/FusionPixel-OFL.txt', 'art/MaShanZheng-OFL.txt'].map(f => readFile(path.join(dir, f), 'utf8')));
const html = source.replace('第一章试看', play ? '序章与第一章试玩' : '第一章试看').replace('</html>', () => '<!--\n' + (a + '\n\n' + b).replaceAll('-->', '-- >') + '\n-->\n</html>').replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>').replace(/<script type="module".*?<\/script>/, () => '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>');
await mkdir(out, { recursive: true }); await writeFile(path.join(out, 'index.html'), html); console.log('Trial page', path.join(out, 'index.html'), Buffer.byteLength(html), 'bytes');
