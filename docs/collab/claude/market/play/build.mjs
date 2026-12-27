// node docs/collab/claude/market/play/build.mjs [world 目录] [输出文件]   第七轮样片 + 市场 → 一个可直接打开的 HTML
// 老文件一个不改：第六、第七轮对下面几样东西的引用，在打包时指到本目录的加长版。
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), up = path.join(here, '../..'), world = path.resolve(process.argv[2] || path.join(here, '../../../gemini/world')), out = path.resolve(process.argv[3] || path.join(here, 'index.html'));
const SWAP = { 'royal/play/scene.js': 'scene.js', 'royal/play/art/front5.png': 'front5.js', 'royal/play/art/occ.png': 'occ.js', 'royal/play/art/scene.json': 'scene-art.js', 'royal/play/art/folk.png': 'folk.js', 'royal/play/art/folk.json': 'folk-meta.js', 'pixel/pixel-actors.js': 'actors.js' }, hit = {};
const relay = { name: 'market-relay', enforce: 'pre', async resolveId(src, from) { if (!from || from.startsWith(here) || !/^\.{1,2}\//.test(src)) return; const file = path.resolve(path.dirname(from.split('?')[0]), src.split('?')[0]), k = path.relative(up, file).split(path.sep).join('/'); if (SWAP[k]) { (hit[k] ||= []).push(path.basename(path.dirname(path.dirname(from)))); return path.join(here, SWAP[k]); } } };
const r = await build({ configFile: false, root: here, logLevel: 'warn', plugins: [relay], resolve: { alias: { '@world': world } }, build: { write: false, assetsInlineLimit: 1e8, target: 'es2022', rollupOptions: { input: path.join(here, 'main.js'), output: { inlineDynamicImports: true, format: 'es' } }, modulePreload: false } });
for (const k of Object.keys(SWAP)) if (!hit[k]) throw new Error('没有接上：' + k);
const js = (Array.isArray(r) ? r[0] : r).output.find((o) => o.type === 'chunk').code.replace(/<\/script/g, '<\\/script');
const css = fs.readFileSync(path.join(world, 'world.css'), 'utf8');
fs.writeFileSync(out, fs.readFileSync(path.join(world, 'index.html'), 'utf8').replace(/<title>.*?<\/title>/, '<title>沿着面包香走进商业街 · 可玩样片</title><meta name="claude:search" content="炉印与远征 可玩样片：从铁匠铺沿河走到商业街，进面包房前店和铜壶酒馆，遇见巡逻的艾琳，看她腰间的剑。像素风俯视角，方向键或摇杆走路。">').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`).replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${js}</script>`));
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB');
