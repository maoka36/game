// node docs/collab/claude/faces/play/build.mjs [world 目录] [输出文件]   第八轮样片 + 表情试做 → 一个可直接打开的 HTML
// 老文件一个不改：沿用第八轮的换件表，另把它拿到的人物绘制换成本目录的 actors.js。
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), up = path.join(here, '../..'), world = path.resolve(process.argv[2] || path.join(here, '../../../gemini/world')), out = path.resolve(process.argv[3] || path.join(here, 'index.html'));
const SWAP = { 'royal/play/scene.js': 'scene.js', 'royal/play/art/front5.png': 'front5.js', 'royal/play/art/occ.png': 'occ.js', 'royal/play/art/scene.json': 'scene-art.js', 'royal/play/art/folk.png': 'folk.js', 'royal/play/art/folk.json': 'folk-meta.js', 'pixel/pixel-actors.js': 'actors.js' }, mk = path.join(up, 'market/play'), hit = {};
const relay = { name: 'market-relay', enforce: 'pre', async resolveId(src, from) { if (!from || from.startsWith(here) || !/^\.{1,2}\//.test(src)) return; const file = path.resolve(path.dirname(from.split('?')[0]), src.split('?')[0]), k = path.relative(up, file).split(path.sep).join('/');
  if (from.startsWith(mk)) { if (k === 'pixel/pixel-actors.js') { hit.faces = 1; return path.join(here, 'actors.js'); } return; }   // 第八轮的包装 → 表情包装 → 第五轮原件
  if (SWAP[k]) { (hit[k] ||= []).push(1); return path.join(mk, SWAP[k]); } } };
const r = await build({ configFile: false, root: here, logLevel: 'warn', plugins: [relay], resolve: { alias: { '@world': world } }, build: { write: false, assetsInlineLimit: 1e8, target: 'es2022', rollupOptions: { input: path.join(here, 'main.js'), output: { inlineDynamicImports: true, format: 'es' } }, modulePreload: false } });
for (const k of ['faces', ...Object.keys(SWAP)]) if (!hit[k]) throw new Error('没有接上：' + k);
const js = (Array.isArray(r) ? r[0] : r).output.find((o) => o.type === 'chunk').code.replace(/<\/script/g, '<\\/script');
const css = fs.readFileSync(path.join(world, 'world.css'), 'utf8');
fs.writeFileSync(out, fs.readFileSync(path.join(world, 'index.html'), 'utf8').replace(/<title>.*?<\/title>/, '<title>艾拉和布兰的表情 · 可玩样片</title><meta name="claude:search" content="炉印与远征 可玩样片：艾拉和布兰平常不笑，打出好剑、剑打坏、被夸、剑太重时才换表情。左上角「表情」可直接切换，也能看旧脸对比。">').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`).replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${js}</script>`));
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB');
