// All paths are relative to capital/. Only the original city also owns dist/index.html.
import { build } from 'vite';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const css = '../docs/collab/gemini/world/world.css';
const pixelLicense = 'pixel/art/FusionPixel-OFL.txt';
const storyLicense = 'next-blade/art/MaShanZheng-OFL.txt';
const read = file => readFile(path.join(root, file), 'utf8');

export const pages = {
  capital:        { input: 'main.js' },
  'next-play':    { input: 'next-blade/play.js', license: storyLicense },
  'next-blade':   { input: 'next-blade/main.js', license: storyLicense },
  'second-play':  { input: 'second-forge/play.js' },
  'second-forge': { input: 'second-forge/demo.js' },
};

function templateFor(name, html) {
  if (name === 'next-play') return html.replace('下一把剑 · 第一章试看', '七号铺 · 第三把剑');
  if (name !== 'second-play') return html;
  const harness = /<div id="sf-harness-wrap">[\s\S]*?<\/details>\s*<\/div>/;
  if (!harness.test(html)) throw new Error('Missing second-forge review panel');
  return html.replace(harness,
    '<footer id="sf-harness-wrap" style="display:flex;align-items:center;justify-content:space-between;color:#ffdb92;font-size:12px">七号铺 · 第二炉独立试玩<button type="button" class="sf-btn sm" id="play-again">重玩试单</button></footer>');
}

export async function buildPage(name, trial = null) {
  const { input, license } = pages[name];
  const template = path.posix.join(path.posix.dirname(input), 'index.html');
  const sources = [template, css, pixelLicense];
  if (license) sources.push(license);
  sources.push('../docs/collab/gemini/audio/SOURCES.md','forge/actions/SOURCES.md');
  if (!name.startsWith('second-')) sources.push('forge/valley/SOURCES.md');
  const [source, styles, ...notices] = await Promise.all(sources.map(read));
  // CSS url() assets (notably fonts) can be inlined without a JS module id.
  const assets = [];
  const { output } = await build({
    define: { 'import.meta.env.HAS_VOICE_TRIAL': JSON.stringify(!!trial), 'import.meta.env.VOICE_TRIAL': JSON.stringify(trial) },
    configFile: false, root, base: './', logLevel: 'warn',
    build: {
      target: 'es2020', write: false,
      assetsInlineLimit(file, content) {
        assets.push(file);
        return content.length < 100_000_000;
      },
      rollupOptions: { input: path.join(root, input), output: { codeSplitting: false } },
    },
  });
  const [entry] = output;
  if (output.length !== 1 || !entry.isEntry) throw new Error(name + ': expected one offline script');
  const templateHtml = templateFor(name, source);
  const link = /<link rel="stylesheet"[^>]*>/;
  const script = /<script type="module".*?<\/script>/;
  if (!link.test(templateHtml) || !script.test(templateHtml) || !templateHtml.includes('</html>')) {
    throw new Error(name + ': incomplete HTML template');
  }
  // Replace closing tags before injecting JS. Use callbacks to preserve literal $ characters.
  const html = templateHtml
    .replace('</html>', () => '<!--\n' + notices.join('\n\n').replaceAll('-->', '-- >') + '\n-->\n</html>')
    .replace(link, () => '<style>' + styles + '</style>')
    .replace(script, () => '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>');
  const dir = path.resolve(root, '../dist', trial ? name + '-voice' : name);
  const file = path.join(dir, 'index.html');
  await mkdir(dir, { recursive: true });
  await writeFile(file, html);
  if (name === 'capital') {
    await copyFile(file, path.join(dir, '../index.html'));
    await copyFile(path.join(root, pixelLicense), path.join(dir, 'FusionPixel-OFL.txt'));
  }
  console.log(name, file, Buffer.byteLength(html), 'bytes');
  return [...sources.map(f => path.join(root, f)), ...entry.moduleIds, ...assets];
}
