// node docs/collab/claude/demo/build.mjs [world 目录] [输出文件]   把真实游戏和演出打成一个可直接打开的 HTML
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), world = path.resolve(process.argv[2] || path.join(here, '../../gemini/world')), out = path.resolve(process.argv[3] || path.join(here, 'index.html'));
const r = await build({ configFile: false, root: here, logLevel: 'warn', resolve: { alias: { '@world': world } }, build: { write: false, assetsInlineLimit: 1e8, lib: { entry: path.join(here, 'main.js'), formats: ['iife'], name: 'demo' } } });
const js = (Array.isArray(r) ? r[0] : r).output.find((o) => o.type === 'chunk').code.replace(/<\/script/g, '<\\/script');
const css = fs.readFileSync(path.join(world, 'world.css'), 'utf8');
fs.writeFileSync(out, fs.readFileSync(path.join(world, 'index.html'), 'utf8').replace(/<title>.*?<\/title>/, '<title>莉雅接单演出 · 接入试样</title>').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`).replace(/<script type="module"[^>]*><\/script>/, () => `<script>${js}</script>`));
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB');
