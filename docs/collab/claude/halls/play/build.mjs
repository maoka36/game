// node docs/collab/claude/halls/play/build.mjs [world 目录] [输出文件]   真实游戏 + 像素铁匠铺与王都街区、两间公会屋子 → 一个可直接打开的 HTML
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), world = path.resolve(process.argv[2] || path.join(here, '../../../gemini/world')), out = path.resolve(process.argv[3] || path.join(here, 'index.html'));
const r = await build({ configFile: false, root: here, logLevel: 'warn', resolve: { alias: { '@world': world } }, build: { write: false, assetsInlineLimit: 1e8, target: 'es2022', rollupOptions: { input: path.join(here, 'main.js'), output: { inlineDynamicImports: true, format: 'es' } }, modulePreload: false } });
const js = (Array.isArray(r) ? r[0] : r).output.find((o) => o.type === 'chunk').code.replace(/<\/script/g, '<\\/script');
const css = fs.readFileSync(path.join(world, 'world.css'), 'utf8');
fs.writeFileSync(out, fs.readFileSync(path.join(world, 'index.html'), 'utf8').replace(/<title>.*?<\/title>/, '<title>两扇门里的生活 · 可玩样片</title><meta name="claude:search" content="炉印与远征 两扇门里的生活 可玩样片：金狮公会大厅、街灯公会后屋">').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`).replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${js}</script>`));
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB');
