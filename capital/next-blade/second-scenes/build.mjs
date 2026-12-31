// 把试玩打成一个离线单页：node capital/next-blade/second-scenes/build.mjs → dist/next-second/index.html
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const dir = fileURLToPath(new URL('.', import.meta.url)), out = path.resolve(dir, '../../../dist/next-second');
const result = await build({ configFile: false, root: path.resolve(dir, '../..'), base: './', logLevel: 'warn', build: { target: 'es2020', assetsInlineLimit: 100_000_000, write: false, rollupOptions: { input: path.join(dir, 'preview/main.js'), output: { codeSplitting: false } } } });
const entry = result.output.find(f => f.type === 'chunk' && f.isEntry); if (!entry || result.output.length !== 1) throw new Error('有没打进来的文件：' + result.output.map(f => f.fileName));
const [source, css, a, b] = await Promise.all(['../index.html', '../../../docs/collab/gemini/world/world.css', '../../pixel/art/FusionPixel-OFL.txt', '../art/MaShanZheng-OFL.txt'].map(f => readFile(path.join(dir, f), 'utf8')));
const html = source.replace(/<title>.*?<\/title>/, () => '<title>第二炉 · 演出试玩</title>').replace('</html>', () => '<!--\n' + (a + '\n\n' + b).replaceAll('-->', '-- >') + '\n-->\n</html>').replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>').replace(/<script type="module".*?<\/script>/, () => '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>');
await mkdir(out, { recursive: true }); await writeFile(path.join(out, 'index.html'), html); console.log('试玩页', path.join(out, 'index.html'), Buffer.byteLength(html), '字节');
