// node docs/collab/claude/a09/play/build.mjs [输出.html]   打成一个能直接打开的单文件
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(process.argv[2] || path.join(here, '../../../../../dist/a09/index.html'));
const r = await build({ configFile: false, root: here, logLevel: 'warn', build: { write: false, assetsInlineLimit: 1e8, target: 'es2022', rollupOptions: { input: path.join(here, 'main.js'), output: { codeSplitting: false } } } });
const js = (Array.isArray(r) ? r[0] : r).output.find((o) => o.type === 'chunk').code.replace(/<\/script/g, '<\\/script');
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, fs.readFileSync(path.join(here, 'index.html'), 'utf8').replace(/<script type="module".*?<\/script>/, () => `<script type="module">${js}</script>`)); console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB');
