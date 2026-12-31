// Standalone screening room: import the live scene player, omit game bootstrap,
// save storage and global UI styles. Vite inlines the illustrations and audio.
import { build } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(root, '../dist/matinee/index.html');
const read = path => readFile(path, 'utf8');

async function fontFaces(file) {
  const path = join(root, file);
  const rules = (await read(path)).match(/@font-face\s*\{[^{}]+\}/g);
  if (!rules?.length) throw new Error('Missing pixel font in ' + file);
  return Promise.all(rules.map(async rule => {
    const rel = rule.match(/url\(['"]?([^'")]+\.woff2)['"]?\)/)?.[1];
    if (!rel) throw new Error('Unsupported pixel font in ' + file);
    const font = await readFile(join(dirname(path), rel));
    return rule.replace(rel, 'data:font/woff2;base64,' + font.toString('base64'));
  }));
}

const fonts = await Promise.all([
  'pixel/pixel-ui.css', 'forge/forge.css', 'halls/play/font.css', 'market/play/font.css',
  'next-blade/font.css', 'next-blade/second-scenes/font.css',
].map(fontFaces));
const notes = await Promise.all([
  'pixel/art/FusionPixel-OFL.txt', '../docs/collab/gemini/audio/SOURCES.md', 'forge/actions/SOURCES.md',
].map(f => read(join(root, f))));
const { output } = await build({
  root, configFile: false, publicDir: false, logLevel: 'warn', base: './',
  // Audio preferences belong to the game. Here a mute toggle lasts one viewing.
  define: { 'globalThis.localStorage': 'undefined' },
  build: {
    write: false, target: 'es2020', assetsInlineLimit: 100_000_000,
    rollupOptions: { input: join(here, 'stage.js'), output: { codeSplitting: false } },
  },
});
if (output.length !== 1 || !output[0].isEntry) throw new Error('Expected one standalone script');
const css = fonts.flat().join('\n') + await read(join(here, 'matinee.css'));
const script = output[0].code.replace(/<\/script/gi, '<\\/script');
const html = (await read(join(here, 'index.html')))
  .replace('<!-- CSS -->', () => '<style>' + css + '</style>')
  .replace('<!-- JS -->', () => '<script type="module">' + script + '</script>')
  .replace('<!-- LICENSE -->', () => '<!--\n' + notes.join('\n').replaceAll('-->', '-- >') + '\n-->');
await mkdir(dirname(out), { recursive: true });
await writeFile(out, html);
console.log('matinee', out, Buffer.byteLength(html), 'bytes');
